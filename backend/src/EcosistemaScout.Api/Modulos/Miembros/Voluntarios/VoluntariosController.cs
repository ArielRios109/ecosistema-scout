using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using EcosistemaScout.Api.Modulos.Base.Configuracion;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.Voluntarios;

public record CargoDto(
    long Id, long TipoCargoId, string Cargo, string Alcance, string? Detalle, long? UnidadId, string? Unidad,
    DateOnly FechaInicio, DateOnly? FechaTermino, bool Vigente, string? DesignadoPor, string? ActaReferencia);

public record TipoCargoDto(long Id, string Codigo, string Nombre, string Alcance, bool EsDirigente, bool EsComite, bool VeTodoElGrupo);

public record VoluntarioResumen(
    long Id, string Rut, string Nombres, string Apellidos, string? Email, string? Telefono, bool TieneCuenta,
    IReadOnlyList<CargoDto> CargosVigentes, string Categoria, DateOnly? CertificadoInhabilidadesFecha,
    DateOnly? CertificadoAntecedentesFecha, string EstadoCertificados, bool RequiereCertificados);

public record VoluntarioDetalle(
    long Id, string Rut, string Nombres, string Apellidos, string? Email, string? Telefono, bool TieneCuenta,
    IReadOnlyList<CargoDto> Cargos, string Categoria, DateOnly? CertificadoInhabilidadesFecha,
    DateOnly? CertificadoAntecedentesFecha, string EstadoCertificados);

/// <summary>Categorías de miembro adulto de la AGSCH (igual que la restricción CHECK).</summary>
public static class CategoriasMiembro
{
    public static readonly IReadOnlyList<string> Todas = ["activo", "colaborador", "cooperador", "honorario"];
}

public class FiltroVoluntarios : ConsultaPaginada
{
    /// <summary>Solo voluntarios con un cargo vigente en esa unidad.</summary>
    public long? UnidadId { get; set; }
    /// <summary>true = solo con cargo vigente; false = solo sin cargo vigente; vacío = todos.</summary>
    public bool? ConCargo { get; set; }
    /// <summary>true = solo dirigentes con cargo vigente y certificados faltantes o vencidos.</summary>
    public bool? CertificadosPendientes { get; set; }
}

public record SolicitudVoluntario(
    [Required(ErrorMessage = "Ingresa el RUT.")][RutValido] string Rut,
    [Required(ErrorMessage = "Ingresa los nombres.")][MaxLength(80, ErrorMessage = "Los nombres admiten hasta 80 caracteres.")] string Nombres,
    [Required(ErrorMessage = "Ingresa los apellidos.")][MaxLength(80, ErrorMessage = "Los apellidos admiten hasta 80 caracteres.")] string Apellidos,
    [EmailAddress(ErrorMessage = "El correo no es válido.")][MaxLength(120, ErrorMessage = "El correo admite hasta 120 caracteres.")] string? Email,
    [MaxLength(20, ErrorMessage = "El teléfono admite hasta 20 caracteres.")] string? Telefono,
    string? Categoria = null,
    DateOnly? CertificadoInhabilidadesFecha = null,
    DateOnly? CertificadoAntecedentesFecha = null);

public record SolicitudCargo(
    long TipoCargoId,
    long? UnidadId,
    DateOnly FechaInicio,
    DateOnly? FechaTermino,
    [MaxLength(120, ErrorMessage = "Quién lo designó admite hasta 120 caracteres.")] string? DesignadoPor = null,
    [MaxLength(60, ErrorMessage = "La referencia al acta admite hasta 60 caracteres.")] string? ActaReferencia = null,
    [MaxLength(60, ErrorMessage = "El detalle admite hasta 60 caracteres.")] string? Detalle = null);

public record SolicitudTerminarCargo(DateOnly? FechaTermino);

/// <summary>
/// Voluntarios adultos del grupo (dirigentes, guiadoras, apoyo) y sus cargos del catálogo de la AGSCH, con fechas de
/// inicio y término. Un cargo sin término, o con término futuro, está vigente; los terminados quedan como historial.
/// </summary>
[ApiController]
[Route("api/miembros/voluntarios")]
[Authorize(Policy = Politicas.Miembros)]
public class VoluntariosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ResponseData<Pagina<VoluntarioResumen>>> Listar([FromQuery] FiltroVoluntarios filtro, CancellationToken ct)
    {
        var hoy = Hoy();
        var consulta = db.Voluntarios.AsNoTracking();
        if (filtro.BuscarNormalizado is { } texto)
        {
            var rut = texto.Replace(".", "").Replace(" ", "");
            consulta = consulta.Where(v =>
                (v.Nombres + " " + v.Apellidos).ToLower().Contains(texto)
                || (v.Email != null && v.Email.ToLower().Contains(texto))
                || v.Rut.ToLower().Contains(rut)
                || v.Cargos.Any(c => c.TipoCargo.Nombre.ToLower().Contains(texto)));
        }
        if (filtro.UnidadId is { } unidadId)
        {
            consulta = consulta.Where(v => v.Cargos.Any(c => c.UnidadId == unidadId && (c.FechaTermino == null || c.FechaTermino >= hoy)));
        }
        if (filtro.CertificadosPendientes == true)
        {
            var limite = hoy.AddMonths(-ParametrosGrupo.MesesVigenciaCertificados);
            consulta = FiltrarCertificadosPendientes(consulta, hoy, limite);
        }
        if (filtro.ConCargo is { } conCargo)
        {
            consulta = consulta.Where(v => v.Cargos.Any(c => c.FechaTermino == null || c.FechaTermino >= hoy) == conCargo);
        }

        var pagina = await consulta.OrderBy(v => v.Apellidos).ThenBy(v => v.Nombres).PaginarAsync(filtro, ct);
        var ids = pagina.Elementos.Select(v => v.Id).ToList();
        var cargos = (await CargosAsync(c => ids.Contains(c.VoluntarioId) && (c.FechaTermino == null || c.FechaTermino >= hoy), ct))
            .ToLookup(c => c.VoluntarioId, c => c.Dto);
        // Los certificados semestrales se piden a quienes tienen un cargo vigente de dirigente.
        var dirigentes = (await db.CargosVoluntario.AsNoTracking()
            .Where(c => ids.Contains(c.VoluntarioId) && c.TipoCargo.EsDirigente && (c.FechaTermino == null || c.FechaTermino >= hoy))
            .Select(c => c.VoluntarioId).Distinct().ToListAsync(ct)).ToHashSet();

        return ResponseData.Ok(new Pagina<VoluntarioResumen>(
            pagina.Elementos.Select(v => new VoluntarioResumen(v.Id, Rut.Formatear(v.Rut), v.Nombres, v.Apellidos, v.Email,
                v.Telefono, v.UsuarioId != null, cargos[v.Id].ToList(), v.Categoria, v.CertificadoInhabilidadesFecha,
                v.CertificadoAntecedentesFecha,
                ParametrosGrupo.EstadoCertificados(v.CertificadoInhabilidadesFecha, v.CertificadoAntecedentesFecha, hoy),
                dirigentes.Contains(v.Id))).ToList(),
            pagina.Total, pagina.PaginaActual, pagina.Tamano));
    }

    /// <summary>Indica si ya hay un voluntario con ese RUT, para avisarlo en el formulario antes de pedir el resto de los datos.</summary>
    [HttpGet("existe")]
    public async Task<IActionResult> Existe([FromQuery] string? rut, CancellationToken ct)
    {
        if (!Rut.EsValido(rut)) return BadRequest(ResponseData.Error("El RUT no es válido."));
        var normalizado = Rut.Normalizar(rut!);
        var registrado = await db.Voluntarios.AsNoTracking()
            .Where(x => x.Rut == normalizado)
            .Select(x => new RutRegistrado(true, x.Id, x.Nombres + " " + x.Apellidos))
            .FirstOrDefaultAsync(ct);
        return Ok(ResponseData.Ok(registrado ?? RutRegistrado.Libre));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> Obtener(long id, CancellationToken ct)
    {
        var detalle = await DetalleAsync(id, ct);
        return detalle is null ? NoEncontrado() : Ok(ResponseData.Ok(detalle));
    }

    [HttpPost]
    public async Task<IActionResult> Crear(SolicitudVoluntario solicitud, CancellationToken ct)
    {
        if (ValidarDatos(solicitud) is { } errorDatos) return errorDatos;
        var rut = Rut.Normalizar(solicitud.Rut);
        if (await db.Voluntarios.AnyAsync(v => v.Rut == rut, ct))
        {
            return Conflict(ResponseData.Error("Ya existe un voluntario con ese RUT."));
        }

        var voluntario = new Voluntario();
        Copiar(solicitud, voluntario, rut);
        db.Voluntarios.Add(voluntario);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Obtener), new { id = voluntario.Id },
            ResponseData.Ok(await DetalleAsync(voluntario.Id, ct), "Voluntario registrado."));
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Editar(long id, SolicitudVoluntario solicitud, CancellationToken ct)
    {
        var voluntario = await db.Voluntarios.FindAsync([id], ct);
        if (voluntario is null) return NoEncontrado();

        if (ValidarDatos(solicitud) is { } errorDatos) return errorDatos;
        var rut = Rut.Normalizar(solicitud.Rut);
        if (await db.Voluntarios.AnyAsync(v => v.Id != id && v.Rut == rut, ct))
        {
            return Conflict(ResponseData.Error("Ya existe otro voluntario con ese RUT."));
        }

        Copiar(solicitud, voluntario, rut);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Datos del voluntario actualizados."));
    }

    /// <summary>Solo se elimina un voluntario sin cargos (los que tuvieron cargos se conservan como historial).</summary>
    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Eliminar(long id, CancellationToken ct)
    {
        var voluntario = await db.Voluntarios.FindAsync([id], ct);
        if (voluntario is null) return NoEncontrado();
        if (await db.CargosVoluntario.AnyAsync(c => c.VoluntarioId == id, ct))
        {
            return Conflict(ResponseData.Error("El voluntario tiene cargos registrados y se conserva como historial. Termina sus cargos vigentes."));
        }

        db.Voluntarios.Remove(voluntario);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok<object?>(null, "Voluntario eliminado."));
    }

    // ----- Cargos -----

    /// <summary>Catálogo de cargos para elegir al asignar uno.</summary>
    [HttpGet("~/api/miembros/tipos-cargo")]
    public async Task<ResponseData<IReadOnlyList<TipoCargoDto>>> TiposCargo(CancellationToken ct) =>
        ResponseData.Ok<IReadOnlyList<TipoCargoDto>>(await db.TiposCargo.AsNoTracking().OrderBy(t => t.Orden)
            .Select(t => new TipoCargoDto(t.Id, t.Codigo, t.Nombre, t.Alcance, t.EsDirigente, t.EsComite, t.VeTodoElGrupo))
            .ToListAsync(ct));

    [HttpPost("{id:long}/cargos")]
    public async Task<IActionResult> AgregarCargo(long id, SolicitudCargo solicitud, CancellationToken ct)
    {
        if (!await db.Voluntarios.AnyAsync(v => v.Id == id, ct)) return NoEncontrado();
        var (error, tipo) = await ValidarCargoAsync(solicitud, ct);
        if (error is not null) return error;
        if (PedirConfirmacion(await AvisosIncompatibilidadAsync(id, tipo!, solicitud, null, ct)) is { } confirmar) return confirmar;

        var cargo = new CargoVoluntario { VoluntarioId = id };
        Copiar(solicitud, tipo!, cargo);
        db.CargosVoluntario.Add(cargo);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Cargo asignado."));
    }

    [HttpPut("{id:long}/cargos/{cargoId:long}")]
    public async Task<IActionResult> EditarCargo(long id, long cargoId, SolicitudCargo solicitud, CancellationToken ct)
    {
        var cargo = await db.CargosVoluntario.FirstOrDefaultAsync(c => c.Id == cargoId && c.VoluntarioId == id, ct);
        if (cargo is null) return CargoNoEncontrado();
        var (error, tipo) = await ValidarCargoAsync(solicitud, ct, cargo.UnidadId);
        if (error is not null) return error;
        if (PedirConfirmacion(await AvisosIncompatibilidadAsync(id, tipo!, solicitud, cargoId, ct)) is { } confirmar) return confirmar;

        Copiar(solicitud, tipo!, cargo);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Cargo actualizado."));
    }

    /// <summary>Termina un cargo vigente (por defecto, hoy). Queda en el historial del voluntario.</summary>
    [HttpPost("{id:long}/cargos/{cargoId:long}/terminar")]
    public async Task<IActionResult> TerminarCargo(long id, long cargoId, SolicitudTerminarCargo solicitud, CancellationToken ct)
    {
        var cargo = await db.CargosVoluntario.FirstOrDefaultAsync(c => c.Id == cargoId && c.VoluntarioId == id, ct);
        if (cargo is null) return CargoNoEncontrado();
        if (cargo.FechaTermino is { } termino && termino < Hoy())
        {
            return Conflict(ResponseData.Error("El cargo ya está terminado."));
        }

        var fecha = solicitud.FechaTermino ?? Hoy();
        if (fecha < cargo.FechaInicio)
        {
            return BadRequest(ResponseData.Error("La fecha de término no puede ser anterior al inicio del cargo."));
        }

        cargo.FechaTermino = fecha;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Cargo terminado."));
    }

    [HttpDelete("{id:long}/cargos/{cargoId:long}")]
    public async Task<IActionResult> EliminarCargo(long id, long cargoId, CancellationToken ct)
    {
        var cargo = await db.CargosVoluntario.FirstOrDefaultAsync(c => c.Id == cargoId && c.VoluntarioId == id, ct);
        if (cargo is null) return CargoNoEncontrado();

        db.CargosVoluntario.Remove(cargo);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Cargo eliminado."));
    }

    /// <summary>
    /// El cargo debe existir en el catálogo y las fechas ser coherentes. Los cargos de unidad exigen una unidad existente
    /// (y activa, si cambia); los de grupo no llevan unidad.
    /// </summary>
    private async Task<(IActionResult? Error, TipoCargo? Tipo)> ValidarCargoAsync(
        SolicitudCargo solicitud, CancellationToken ct, long? unidadActual = null)
    {
        var tipo = await db.TiposCargo.AsNoTracking().FirstOrDefaultAsync(t => t.Id == solicitud.TipoCargoId, ct);
        if (tipo is null) return (BadRequest(ResponseData.Error("Selecciona un cargo del catálogo.")), null);
        if (solicitud.FechaInicio == default || solicitud.FechaInicio > Hoy())
        {
            return (BadRequest(ResponseData.Error("La fecha de inicio no puede quedar vacía ni ser futura.")), null);
        }
        if (solicitud.FechaTermino is { } termino && termino < solicitud.FechaInicio)
        {
            return (BadRequest(ResponseData.Error("La fecha de término no puede ser anterior al inicio.")), null);
        }
        if (tipo.Alcance == Voluntarios.TiposCargo.AlcanceUnidad && solicitud.UnidadId is null)
        {
            return (BadRequest(ResponseData.Error($"El cargo {tipo.Nombre} es de una unidad: selecciónala.")), null);
        }
        if (tipo.Alcance != Voluntarios.TiposCargo.AlcanceGrupo && solicitud.UnidadId is { } unidadId)
        {
            var unidad = await db.Unidades.AsNoTracking().FirstOrDefaultAsync(u => u.Id == unidadId, ct);
            if (unidad is null) return (BadRequest(ResponseData.Error("Selecciona una unidad válida.")), null);
            if (!unidad.Activa && unidadId != unidadActual) return (Conflict(ResponseData.Error("La unidad seleccionada está desactivada.")), null);
        }
        return (null, tipo);
    }

    private static void Copiar(SolicitudCargo solicitud, TipoCargo tipo, CargoVoluntario cargo)
    {
        cargo.TipoCargoId = tipo.Id;
        cargo.UnidadId = tipo.Alcance == Voluntarios.TiposCargo.AlcanceGrupo ? null : solicitud.UnidadId;
        cargo.FechaInicio = solicitud.FechaInicio;
        cargo.FechaTermino = solicitud.FechaTermino;
        cargo.DesignadoPor = Limpio(solicitud.DesignadoPor);
        cargo.ActaReferencia = Limpio(solicitud.ActaReferencia);
        cargo.Detalle = Limpio(solicitud.Detalle);
    }

    /// <summary>
    /// Art. 87 del Reglamento: una dirigente o un dirigente que también es apoderado no puede tener cargo en el Comité,
    /// salvo que sea Responsable o Asistente de Grupo. No bloquea: se avisa para que la persona confirme.
    /// </summary>
    private async Task<List<string>> AvisosIncompatibilidadAsync(
        long voluntarioId, TipoCargo nuevo, SolicitudCargo solicitud, long? cargoEditado, CancellationToken ct)
    {
        var avisos = new List<string>();
        var terminado = solicitud.FechaTermino is { } t && t < Hoy();
        if (terminado || !(nuevo.EsDirigente || nuevo.EsComite)) return avisos;

        var voluntario = await db.Voluntarios.AsNoTracking().FirstAsync(v => v.Id == voluntarioId, ct);
        var esApoderado = await db.Apoderados.AnyAsync(a =>
            a.Rut == voluntario.Rut || (voluntario.UsuarioId != null && a.UsuarioId == voluntario.UsuarioId), ct);
        if (!esApoderado) return avisos;

        var hoy = Hoy();
        var vigentes = await db.CargosVoluntario.AsNoTracking()
            .Where(c => c.VoluntarioId == voluntarioId && c.Id != cargoEditado && (c.FechaTermino == null || c.FechaTermino >= hoy))
            .Select(c => new { c.TipoCargo.Id, c.TipoCargo.EsDirigente, c.TipoCargo.EsComite })
            .ToListAsync(ct);
        var tiposVigentes = vigentes.Select(c => (c.Id, c.EsDirigente, c.EsComite)).Append((nuevo.Id, nuevo.EsDirigente, nuevo.EsComite)).ToList();

        var esRgOAg = tiposVigentes.Any(c => c.Id is Voluntarios.TiposCargo.ResponsableGrupo or Voluntarios.TiposCargo.AsistenteGrupo);
        if (tiposVigentes.Any(c => c.EsDirigente) && tiposVigentes.Any(c => c.EsComite) && !esRgOAg)
        {
            avisos.Add("Esta persona es apoderada y quedaría con un cargo de dirigente y otro en el Comité: el Art. 87 del Reglamento lo impide, salvo que sea Responsable o Asistente de Grupo.");
        }
        return avisos;
    }

    /// <summary>Si hay avisos y la persona aún no los confirmó, responde 409 con ellos y no guarda.</summary>
    private ConflictObjectResult? PedirConfirmacion(IReadOnlyList<string> avisos) =>
        avisos.Count == 0 || ConfirmacionAvisos.Confirmado(Request)
            ? null
            : Conflict(ResponseData.ErrorConDatos("Revisa los avisos antes de guardar.", new AvisosPorConfirmar(true, avisos)));

    private async Task<List<(long VoluntarioId, CargoDto Dto)>> CargosAsync(
        System.Linq.Expressions.Expression<Func<CargoVoluntario, bool>> condicion, CancellationToken ct)
    {
        var hoy = Hoy();
        var cargos = await db.CargosVoluntario.AsNoTracking()
            .Where(condicion)
            .OrderBy(c => c.FechaTermino != null).ThenByDescending(c => c.FechaInicio)
            .Select(c => new
            {
                c.VoluntarioId, c.Id, c.TipoCargoId, Cargo = c.TipoCargo.Nombre, c.TipoCargo.Alcance, c.Detalle, c.UnidadId,
                Unidad = c.Unidad != null ? c.Unidad.Nombre : null, c.FechaInicio, c.FechaTermino, c.DesignadoPor, c.ActaReferencia,
            })
            .ToListAsync(ct);
        return cargos.Select(c => (c.VoluntarioId, new CargoDto(c.Id, c.TipoCargoId, c.Cargo, c.Alcance, c.Detalle, c.UnidadId, c.Unidad,
            c.FechaInicio, c.FechaTermino, c.FechaTermino is null || c.FechaTermino >= hoy, c.DesignadoPor, c.ActaReferencia))).ToList();
    }

    private async Task<VoluntarioDetalle?> DetalleAsync(long id, CancellationToken ct)
    {
        var v = await db.Voluntarios.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (v is null) return null;

        var cargos = (await CargosAsync(c => c.VoluntarioId == id, ct)).Select(c => c.Dto).ToList();
        return new VoluntarioDetalle(v.Id, Rut.Formatear(v.Rut), v.Nombres, v.Apellidos, v.Email, v.Telefono, v.UsuarioId != null, cargos,
            v.Categoria, v.CertificadoInhabilidadesFecha, v.CertificadoAntecedentesFecha,
            ParametrosGrupo.EstadoCertificados(v.CertificadoInhabilidadesFecha, v.CertificadoAntecedentesFecha, Hoy()));
    }

    /// <summary>
    /// Dirigentes (cargo vigente de dirigente) con algún certificado sin registrar o con más de un semestre.
    /// También lo usa el resumen de inicio para contarlos.
    /// </summary>
    public static IQueryable<Voluntario> FiltrarCertificadosPendientes(IQueryable<Voluntario> consulta, DateOnly hoy, DateOnly limite) =>
        consulta.Where(v => v.Cargos.Any(c => c.TipoCargo.EsDirigente && (c.FechaTermino == null || c.FechaTermino >= hoy))
            && (v.CertificadoInhabilidadesFecha == null || v.CertificadoAntecedentesFecha == null
                || v.CertificadoInhabilidadesFecha < limite || v.CertificadoAntecedentesFecha < limite));

    private BadRequestObjectResult? ValidarDatos(SolicitudVoluntario solicitud)
    {
        if (solicitud.Categoria is { } categoria && !CategoriasMiembro.Todas.Contains(categoria))
        {
            return BadRequest(ResponseData.Error("La categoría de miembro no es válida."));
        }
        if (solicitud.CertificadoInhabilidadesFecha > Hoy() || solicitud.CertificadoAntecedentesFecha > Hoy())
        {
            return BadRequest(ResponseData.Error("La fecha de un certificado no puede ser futura."));
        }
        return null;
    }

    private static void Copiar(SolicitudVoluntario solicitud, Voluntario voluntario, string rut)
    {
        voluntario.Rut = rut;
        voluntario.Nombres = solicitud.Nombres.Trim();
        voluntario.Apellidos = solicitud.Apellidos.Trim();
        voluntario.Email = string.IsNullOrWhiteSpace(solicitud.Email) ? null : solicitud.Email.Trim().ToLowerInvariant();
        voluntario.Telefono = string.IsNullOrWhiteSpace(solicitud.Telefono) ? null : solicitud.Telefono.Trim();
        voluntario.Categoria = solicitud.Categoria ?? voluntario.Categoria;
        voluntario.CertificadoInhabilidadesFecha = solicitud.CertificadoInhabilidadesFecha;
        voluntario.CertificadoAntecedentesFecha = solicitud.CertificadoAntecedentesFecha;
    }

    private static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Now);

    private static string? Limpio(string? texto) => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    private NotFoundObjectResult NoEncontrado() => NotFound(ResponseData.Error("No se encontró el voluntario."));
    private NotFoundObjectResult CargoNoEncontrado() => NotFound(ResponseData.Error("No se encontró el cargo."));
}
