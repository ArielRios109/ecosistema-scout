using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Eventos;

public record UnidadEvento(long Id, string Nombre, string Rama);

/// <param name="Aviso">Recordatorio del Art. 71 si es una salida, excursión o campamento con menos de 15 días consecutivos de anticipación.</param>
public record EventoDto(
    long Id, string Titulo, string Tipo, DateTime Inicio, DateTime Fin, string? Lugar, bool DeTodoElGrupo,
    IReadOnlyList<UnidadEvento> Unidades, long? ResponsableId, string? Responsable, string Estado, string? Descripcion,
    string? CreadoPor, DateTime CreatedAt, DateTime UpdatedAt, bool PuedeEditar, string? Aviso);

public record SolicitudEvento(
    [Required(ErrorMessage = "Ingresa el título.")][MaxLength(120, ErrorMessage = "El título admite hasta 120 caracteres.")] string Titulo,
    [Required(ErrorMessage = "Indica el tipo de evento.")] string Tipo,
    DateTime Inicio,
    DateTime Fin,
    [MaxLength(160, ErrorMessage = "El lugar admite hasta 160 caracteres.")] string? Lugar,
    bool DeTodoElGrupo,
    IReadOnlyList<long>? Unidades,
    long? ResponsableId,
    [Required(ErrorMessage = "Indica el estado.")] string Estado,
    [MaxLength(2000, ErrorMessage = "La descripción admite hasta 2000 caracteres.")] string? Descripcion);

/// <summary>
/// Planificación de actividades del grupo: días de actividades, salidas, excursiones, campamentos y eventos especiales,
/// de todo el grupo o de una o más unidades. Quién ve y edita cada uno lo decide <see cref="ServicioAccesoEventos"/>.
/// </summary>
[ApiController]
[Route("api/eventos")]
[Authorize(Policy = Politicas.Eventos)]
public class EventosController(AppDbContext db, IUsuarioActual usuarioActual, ServicioAccesoEventos accesoEventos) : ControllerBase
{
    /// <summary>Días consecutivos de anticipación con que se informa una salida al distrito (Reglamento, Art. 71).</summary>
    public const int DiasAvisoDistrito = 15;
    public const string TextoAvisoDistrito =
        "Recuerda informar la salida al distrito con 15 días consecutivos de anticipación, con el lugar y un contacto de emergencia (Art. 71).";
    /// <summary>En excursiones y campamentos se avisa además a Bomberos, CONAF y al servicio de salud (Art. 71).</summary>
    public const string TextoAvisoExcursion =
        "Recuerda informar la salida al distrito y avisar a Bomberos, CONAF y al servicio de salud con 15 días consecutivos de anticipación (Art. 71).";

    /// <summary>Eventos que se cruzan con el rango (incluye los de varios días que empiezan antes o terminan después).</summary>
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta, [FromQuery] string? tipo, CancellationToken ct)
    {
        if (hasta < desde) return BadRequest(ResponseData.Error("La fecha final debe ser igual o posterior a la inicial."));
        if (hasta.DayNumber - desde.DayNumber > 400) return BadRequest(ResponseData.Error("Consulta un rango de hasta 400 días."));
        if (tipo is not null && !TiposEvento.Todos.Contains(tipo)) return BadRequest(ResponseData.Error("El tipo de evento no es válido."));

        var inicio = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.AddDays(1).ToDateTime(TimeOnly.MinValue);
        var acceso = await accesoEventos.ObtenerAsync(ct);
        var consulta = acceso.Filtrar(db.Eventos.AsNoTracking()).Where(e => e.Inicio < fin && e.Fin >= inicio);
        if (tipo is not null) consulta = consulta.Where(e => e.Tipo == tipo);
        return Ok(ResponseData.Ok(await ProyectarAsync(consulta.OrderBy(e => e.Inicio), acceso, ct)));
    }

    /// <summary>Próximos eventos no cancelados que terminan desde ahora hasta dentro de N días (para el inicio).</summary>
    [HttpGet("proximos")]
    public async Task<IActionResult> Proximos([FromQuery, Range(1, 90)] int dias = 14, [FromQuery, Range(1, 50)] int maximo = 5,
        CancellationToken ct = default)
    {
        var ahora = DateTime.Now;
        var limite = DateTime.Today.AddDays(dias + 1);
        var acceso = await accesoEventos.ObtenerAsync(ct);
        var consulta = acceso.Filtrar(db.Eventos.AsNoTracking())
            .Where(e => e.Estado != EstadosEvento.Cancelado && e.Fin >= ahora && e.Inicio < limite)
            .OrderBy(e => e.Inicio)
            .Take(maximo);
        return Ok(ResponseData.Ok(await ProyectarAsync(consulta, acceso, ct)));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> Obtener(long id, CancellationToken ct)
    {
        var acceso = await accesoEventos.ObtenerAsync(ct);
        var evento = (await ProyectarAsync(acceso.Filtrar(db.Eventos.AsNoTracking()).Where(e => e.Id == id), acceso, ct)).SingleOrDefault();
        return evento is null ? NoEncontrado() : Ok(ResponseData.Ok(evento));
    }

    [HttpPost]
    public async Task<IActionResult> Crear(SolicitudEvento solicitud, CancellationToken ct)
    {
        var acceso = await accesoEventos.ObtenerAsync(ct);
        if (!acceso.PuedeCrear) return SinPermiso("No tienes permiso para crear eventos.");
        if (await ValidarAsync(solicitud, ct) is { } error) return BadRequest(ResponseData.Error(error));
        var unidades = solicitud.DeTodoElGrupo ? [] : solicitud.Unidades!.Distinct().ToList();
        if (!acceso.PuedeEditar(solicitud.DeTodoElGrupo, unidades))
        {
            return SinPermiso("Solo puedes crear eventos de tus unidades. Los eventos de grupo los crean el RG o el AG.");
        }

        var evento = new Evento { CreadoPorId = usuarioActual.Id };
        Aplicar(evento, solicitud, unidades);
        db.Eventos.Add(evento);
        await db.SaveChangesAsync(ct);
        var dto = (await ProyectarAsync(db.Eventos.AsNoTracking().Where(e => e.Id == evento.Id), acceso, ct)).Single();
        return CreatedAtAction(nameof(Obtener), new { id = evento.Id }, ResponseData.Ok(dto, Mensaje("Evento creado.", dto)));
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Actualizar(long id, SolicitudEvento solicitud, CancellationToken ct)
    {
        var acceso = await accesoEventos.ObtenerAsync(ct);
        var evento = await acceso.Filtrar(db.Eventos).Include(e => e.Unidades).SingleOrDefaultAsync(e => e.Id == id, ct);
        if (evento is null) return NoEncontrado();
        if (!acceso.PuedeEditar(evento.DeTodoElGrupo, evento.Unidades.Select(u => u.UnidadId)))
        {
            return SinPermiso("No puedes modificar este evento.");
        }
        if (await ValidarAsync(solicitud, ct) is { } error) return BadRequest(ResponseData.Error(error));
        var unidades = solicitud.DeTodoElGrupo ? [] : solicitud.Unidades!.Distinct().ToList();
        if (!acceso.PuedeEditar(solicitud.DeTodoElGrupo, unidades))
        {
            return SinPermiso("Solo puedes asignar el evento a tus unidades.");
        }

        Aplicar(evento, solicitud, unidades);
        await db.SaveChangesAsync(ct);
        var dto = (await ProyectarAsync(db.Eventos.AsNoTracking().Where(e => e.Id == id), acceso, ct)).Single();
        return Ok(ResponseData.Ok(dto, Mensaje("Evento actualizado.", dto)));
    }

    private static void Aplicar(Evento evento, SolicitudEvento s, IReadOnlyList<long> unidades)
    {
        evento.Titulo = s.Titulo.Trim();
        evento.Tipo = s.Tipo;
        evento.Inicio = DateTime.SpecifyKind(s.Inicio, DateTimeKind.Unspecified);
        evento.Fin = DateTime.SpecifyKind(s.Fin, DateTimeKind.Unspecified);
        evento.Lugar = string.IsNullOrWhiteSpace(s.Lugar) ? null : s.Lugar.Trim();
        evento.DeTodoElGrupo = s.DeTodoElGrupo;
        evento.ResponsableId = s.ResponsableId;
        evento.Estado = s.Estado;
        evento.Descripcion = string.IsNullOrWhiteSpace(s.Descripcion) ? null : s.Descripcion.Trim();
        evento.Unidades.Clear();
        foreach (var u in unidades) evento.Unidades.Add(new EventoUnidad { UnidadId = u });
    }

    private async Task<string?> ValidarAsync(SolicitudEvento s, CancellationToken ct)
    {
        if (!TiposEvento.Todos.Contains(s.Tipo)) return "El tipo de evento no es válido.";
        if (!EstadosEvento.Todos.Contains(s.Estado)) return "El estado del evento no es válido.";
        if (s.Fin < s.Inicio) return "El término debe ser igual o posterior al inicio.";
        if (!s.DeTodoElGrupo)
        {
            var unidades = s.Unidades?.Distinct().ToList() ?? [];
            if (unidades.Count == 0) return "Elige al menos una unidad o marca el evento como de todo el grupo.";
            if (await db.Unidades.CountAsync(u => unidades.Contains(u.Id) && u.Activa, ct) != unidades.Count)
            {
                return "Una de las unidades no existe o no está activa.";
            }
        }
        if (s.ResponsableId is { } r && !await db.Voluntarios.AnyAsync(v => v.Id == r, ct)) return "El responsable no es un voluntario registrado.";
        return null;
    }

    /// <summary>Recordatorio del Art. 71 para salidas, excursiones y campamentos pendientes que empiezan en menos de 15 días.</summary>
    public static bool RequiereAvisoDistrito(string tipo, string estado, DateTime inicio, DateTime ahora) =>
        tipo is TiposEvento.Salida or TiposEvento.Excursion or TiposEvento.Campamento
        && estado is EstadosEvento.Preparacion or EstadosEvento.Confirmado
        && inicio >= ahora && inicio < ahora.Date.AddDays(DiasAvisoDistrito);

    private static string Mensaje(string texto, EventoDto dto) => dto.Aviso is null ? texto : $"{texto} {dto.Aviso}";

    private static async Task<IReadOnlyList<EventoDto>> ProyectarAsync(IQueryable<Evento> consulta, AccesoEventos acceso, CancellationToken ct)
    {
        var filas = await consulta.Select(e => new
        {
            e.Id, e.Titulo, e.Tipo, e.Inicio, e.Fin, e.Lugar, e.DeTodoElGrupo,
            Unidades = e.Unidades.OrderBy(u => u.Unidad.Nombre)
                .Select(u => new UnidadEvento(u.UnidadId, u.Unidad.Nombre, u.Unidad.Rama)).ToList(),
            e.ResponsableId,
            Responsable = e.Responsable == null ? null : e.Responsable.Nombres + " " + e.Responsable.Apellidos,
            e.Estado, e.Descripcion,
            CreadoPor = e.CreadoPor == null ? null : e.CreadoPor.Nombre,
            e.CreatedAt, e.UpdatedAt,
        }).ToListAsync(ct);

        var ahora = DateTime.Now;
        return filas.Select(e => new EventoDto(e.Id, e.Titulo, e.Tipo, e.Inicio, e.Fin, e.Lugar, e.DeTodoElGrupo, e.Unidades,
            e.ResponsableId, e.Responsable, e.Estado, e.Descripcion, e.CreadoPor, e.CreatedAt, e.UpdatedAt,
            acceso.PuedeEditar(e.DeTodoElGrupo, e.Unidades.Select(u => u.Id)),
            RequiereAvisoDistrito(e.Tipo, e.Estado, e.Inicio, ahora)
                ? (e.Tipo == TiposEvento.Salida ? TextoAvisoDistrito : TextoAvisoExcursion)
                : null)).ToList();
    }

    private ObjectResult SinPermiso(string mensaje) => StatusCode(StatusCodes.Status403Forbidden, ResponseData.Error(mensaje));

    private NotFoundObjectResult NoEncontrado() => NotFound(ResponseData.Error("No se encontró el evento."));
}
