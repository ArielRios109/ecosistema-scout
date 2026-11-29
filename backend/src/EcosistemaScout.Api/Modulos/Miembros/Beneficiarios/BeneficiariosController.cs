using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using EcosistemaScout.Api.Modulos.Base.Configuracion;
using EcosistemaScout.Api.Modulos.Miembros.Apoderados;
using EcosistemaScout.Api.Modulos.Miembros.Contactos;
using EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;
using EcosistemaScout.Api.Modulos.Miembros.Unidades;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.Beneficiarios;

/// <summary>Estados del beneficiario y tipos de movimiento del historial (iguales a las restricciones CHECK).</summary>
public static class EstadosBeneficiario
{
    public const string Activo = "activo";
    public const string Retirado = "retirado";
}

public static class TiposHistorial
{
    public const string Ingreso = "ingreso";
    public const string CambioUnidad = "cambio_unidad";
    public const string CambioPatrulla = "cambio_patrulla";
    public const string Retiro = "retiro";
    public const string Reingreso = "reingreso";
}

/// <summary>
/// Avisos por los que se puede filtrar el listado (los usa también el resumen de inicio para contarlos).
/// Las condiciones se traducen a SQL, así que el conteo se hace en la base de datos.
/// </summary>
public static class AvisosBeneficiario
{
    public const string Egreso = "egreso";
    public const string EdadMaxima = "edad-maxima";
    public const string FichaDesactualizada = "ficha-desactualizada";
    public const string SinFicha = "sin-ficha";
    /// <summary>Sin Autorización de Uso de Imagen y Voz vigente (falta, venció o se revocó).</summary>
    public const string ImagenPendiente = "imagen-pendiente";

    public static readonly IReadOnlyList<string> Todos = [Egreso, EdadMaxima, FichaDesactualizada, SinFicha, ImagenPendiente];

    public static IQueryable<Beneficiario> Filtrar(IQueryable<Beneficiario> consulta, string aviso, ParametrosGrupo parametros)
    {
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var cumplioEgreso = hoy.AddYears(-parametros.EdadEgreso);
        var cumplioMaxima = hoy.AddYears(-parametros.EdadMaxima);
        var limiteFicha = parametros.LimiteFicha;
        var limiteImagen = hoy.AddMonths(-parametros.MesesVigenciaImagen);
        return aviso switch
        {
            Egreso => consulta.Where(b => b.FechaNacimiento <= cumplioEgreso && b.FechaNacimiento > cumplioMaxima),
            EdadMaxima => consulta.Where(b => b.FechaNacimiento <= cumplioMaxima),
            FichaDesactualizada => consulta.Where(b => b.FichaMedica != null && b.FichaMedica.UpdatedAt < limiteFicha),
            SinFicha => consulta.Where(b => b.FichaMedica == null),
            ImagenPendiente => consulta.Where(b => b.AutorizacionImagenRevocadaEl != null
                || b.AutorizacionImagenFecha == null || b.AutorizacionImagenFecha < limiteImagen),
            _ => consulta,
        };
    }
}

public class FiltroBeneficiarios : ConsultaPaginada
{
    public long? UnidadId { get; set; }
    public long? PatrullaId { get; set; }
    /// <summary>activo o retirado; vacío = todos.</summary>
    public string? Estado { get; set; }
    /// <summary>Uno de <see cref="AvisosBeneficiario.Todos"/>, para ver solo a quienes tienen ese aviso.</summary>
    public string? Aviso { get; set; }
}

public record BeneficiarioResumen(
    long Id, string Rut, string Nombres, string Apellidos, DateOnly FechaNacimiento, int Edad,
    long UnidadId, string Unidad, long? PatrullaId, string? Patrulla, string Estado, DateOnly FechaIngreso,
    string? AvisoEdad, string EstadoFicha, string EstadoImagen);

public record BeneficiarioDetalle(
    long Id, string Rut, string Nombres, string Apellidos, DateOnly FechaNacimiento, int Edad, string? Direccion,
    long UnidadId, string Unidad, string Rama, long? PatrullaId, string? Patrulla, string Estado, DateOnly FechaIngreso,
    short? RegistroInstitucionalAnio, string? AvisoEdad, string EstadoFicha, string EstadoImagen,
    DateOnly? AutorizacionImagenFecha, DateOnly? AutorizacionImagenRevocadaEl)
{
    /// <summary>Quien consulta puede ver la ficha médica (mínimo acceso).</summary>
    public bool PuedeVerFicha { get; init; }
}

public record SolicitudAutorizacionImagen(DateOnly? Fecha);

public record MovimientoHistorial(
    long Id, string Tipo, DateOnly Fecha, string? UnidadOrigen, string? UnidadDestino, string? Detalle, string? Usuario);

public record SolicitudBeneficiario(
    [Required(ErrorMessage = "Ingresa el RUT.")][RutValido] string Rut,
    [Required(ErrorMessage = "Ingresa los nombres.")][MaxLength(80, ErrorMessage = "Los nombres admiten hasta 80 caracteres.")] string Nombres,
    [Required(ErrorMessage = "Ingresa los apellidos.")][MaxLength(80, ErrorMessage = "Los apellidos admiten hasta 80 caracteres.")] string Apellidos,
    DateOnly FechaNacimiento,
    [MaxLength(200, ErrorMessage = "La dirección admite hasta 200 caracteres.")] string? Direccion,
    long UnidadId,
    long? PatrullaId,
    DateOnly? FechaIngreso,
    [Range(1900, 2100, ErrorMessage = "El año de registro institucional no es válido.")] short? RegistroInstitucionalAnio);

public record SolicitudMovimiento(
    DateOnly? Fecha,
    [MaxLength(255, ErrorMessage = "El detalle admite hasta 255 caracteres.")] string? Detalle,
    long? UnidadId = null,
    long? PatrullaId = null);

/// <summary>Apoderado de la inscripción: uno ya registrado (ApoderadoId) o uno nuevo (Nuevo), nunca ambos.</summary>
public record ApoderadoInscripcion(
    long? ApoderadoId,
    SolicitudApoderado? Nuevo,
    [Required(ErrorMessage = "Indica el parentesco del apoderado.")][MaxLength(40, ErrorMessage = "El parentesco admite hasta 40 caracteres.")] string Parentesco,
    bool EsPrincipal);

/// <summary>Inscripción completa de un beneficiario: sus datos, apoderados, contactos y ficha médica (opcional).</summary>
public record SolicitudInscripcion(
    [Required(ErrorMessage = "Faltan los datos del beneficiario.")] SolicitudBeneficiario Beneficiario,
    IReadOnlyList<ApoderadoInscripcion>? Apoderados,
    IReadOnlyList<SolicitudContacto>? Contactos,
    SolicitudFichaMedica? FichaMedica);

/// <summary>
/// Beneficiarios (niños, niñas y jóvenes). Los gestionan administración y dirigentes.
/// Cada ingreso, cambio de unidad o patrulla, retiro y reingreso queda en el historial automáticamente.
/// Un beneficiario nunca se borra: se retira.
/// </summary>
[ApiController]
[Route("api/miembros/beneficiarios")]
[Authorize(Policy = Politicas.Miembros)]
public class BeneficiariosController(
    AppDbContext db, IUsuarioActual usuarioActual, CifradoFichaMedica cifrado, ServicioParametros parametros,
    ServicioAccesoFicha accesoFicha, ServicioAlcance alcance) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] FiltroBeneficiarios filtro, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(filtro.Estado) && filtro.Estado is not (EstadosBeneficiario.Activo or EstadosBeneficiario.Retirado))
        {
            return BadRequest(ResponseData.Error("El estado debe ser activo o retirado."));
        }

        var p = await parametros.ObtenerAsync(ct);
        var consulta = (await alcance.ObtenerAsync(ct)).Filtrar(db.Beneficiarios.AsNoTracking());
        if (filtro.BuscarNormalizado is { } texto)
        {
            var rut = texto.Replace(".", "").Replace(" ", "");
            consulta = consulta.Where(b =>
                (b.Nombres + " " + b.Apellidos).ToLower().Contains(texto) || b.Rut.ToLower().Contains(rut));
        }
        if (filtro.UnidadId is { } unidadId) consulta = consulta.Where(b => b.UnidadId == unidadId);
        if (filtro.PatrullaId is { } patrullaId) consulta = consulta.Where(b => b.PatrullaId == patrullaId);
        if (!string.IsNullOrWhiteSpace(filtro.Estado)) consulta = consulta.Where(b => b.Estado == filtro.Estado);
        if (!string.IsNullOrWhiteSpace(filtro.Aviso))
        {
            if (!AvisosBeneficiario.Todos.Contains(filtro.Aviso)) return BadRequest(ResponseData.Error("El aviso no es válido."));
            consulta = AvisosBeneficiario.Filtrar(consulta, filtro.Aviso, p);
        }

        var pagina = await consulta
            .OrderBy(b => b.Apellidos).ThenBy(b => b.Nombres)
            .Select(b => new
            {
                b.Id, b.Rut, b.Nombres, b.Apellidos, b.FechaNacimiento, b.UnidadId, Unidad = b.Unidad.Nombre,
                b.PatrullaId, Patrulla = b.Patrulla != null ? b.Patrulla.Nombre : null, b.Estado, b.FechaIngreso,
                FichaActualizada = b.FichaMedica != null ? (DateTime?)b.FichaMedica.UpdatedAt : null,
                b.AutorizacionImagenFecha, b.AutorizacionImagenRevocadaEl,
            })
            .PaginarAsync(filtro, ct);

        var hoy = Hoy();
        var elementos = pagina.Elementos.Select(b => new BeneficiarioResumen(
            b.Id, Rut.Formatear(b.Rut), b.Nombres, b.Apellidos, b.FechaNacimiento, Edad(b.FechaNacimiento, hoy),
            b.UnidadId, b.Unidad, b.PatrullaId, b.Patrulla, b.Estado, b.FechaIngreso,
            p.AvisoEdad(Edad(b.FechaNacimiento, hoy)), p.EstadoFicha(b.FichaActualizada),
            p.EstadoImagen(b.AutorizacionImagenFecha, b.AutorizacionImagenRevocadaEl, hoy))).ToList();

        return Ok(ResponseData.Ok(new Pagina<BeneficiarioResumen>(elementos, pagina.Total, pagina.PaginaActual, pagina.Tamano)));
    }

    /// <summary>Indica si ya hay un beneficiario con ese RUT, para avisarlo en el formulario antes de pedir el resto de los datos.</summary>
    [HttpGet("existe")]
    public async Task<IActionResult> Existe([FromQuery] string? rut, CancellationToken ct)
    {
        if (!Rut.EsValido(rut)) return BadRequest(ResponseData.Error("El RUT no es válido."));
        var normalizado = Rut.Normalizar(rut!);
        var registrado = await db.Beneficiarios.AsNoTracking()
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
    public async Task<IActionResult> Crear(SolicitudBeneficiario solicitud, CancellationToken ct)
    {
        var rut = Rut.Normalizar(solicitud.Rut);
        if (ValidarFechas(solicitud) is { } errorFechas) return errorFechas;
        if (await db.Beneficiarios.AnyAsync(b => b.Rut == rut, ct))
        {
            return Conflict(ResponseData.Error("Ya existe un beneficiario con ese RUT."));
        }
        var avisos = new List<string>();
        if (await ValidarUbicacionAsync(solicitud.UnidadId, solicitud.PatrullaId, avisos, ct) is { } errorUbicacion) return errorUbicacion;
        await AvisarEdadMaximaAsync(solicitud.FechaNacimiento, avisos, ct);
        if (PedirConfirmacion(avisos) is { } confirmar) return confirmar;

        var beneficiario = new Beneficiario
        {
            Rut = rut,
            Nombres = solicitud.Nombres.Trim(),
            Apellidos = solicitud.Apellidos.Trim(),
            FechaNacimiento = solicitud.FechaNacimiento,
            Direccion = Limpio(solicitud.Direccion),
            UnidadId = solicitud.UnidadId,
            PatrullaId = solicitud.PatrullaId,
            FechaIngreso = solicitud.FechaIngreso ?? Hoy(),
            RegistroInstitucionalAnio = solicitud.RegistroInstitucionalAnio,
            Estado = EstadosBeneficiario.Activo,
        };
        db.Beneficiarios.Add(beneficiario);
        Registrar(beneficiario, TiposHistorial.Ingreso, beneficiario.FechaIngreso, null, beneficiario.UnidadId, null);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(Obtener), new { id = beneficiario.Id },
            ResponseData.Ok(await DetalleAsync(beneficiario.Id, ct), "Beneficiario registrado."));
    }

    /// <summary>
    /// Inscribe a un beneficiario con sus apoderados, contactos de emergencia y ficha médica en una sola operación:
    /// todo se guarda con un único SaveChanges (una transacción), así que si algo falla no queda nada a medias.
    /// </summary>
    [HttpPost("inscripcion")]
    public async Task<IActionResult> Inscribir(SolicitudInscripcion solicitud, CancellationToken ct)
    {
        var datos = solicitud.Beneficiario;
        var rut = Rut.Normalizar(datos.Rut);
        if (ValidarFechas(datos) is { } errorFechas) return errorFechas;
        if (await db.Beneficiarios.AnyAsync(b => b.Rut == rut, ct))
        {
            return Conflict(ResponseData.Error("Ya existe un beneficiario con ese RUT."));
        }
        var avisos = new List<string>();
        if (await ValidarUbicacionAsync(datos.UnidadId, datos.PatrullaId, avisos, ct) is { } errorUbicacion) return errorUbicacion;

        var contactos = solicitud.Contactos ?? [];
        if (contactos.Count > ContactosController.Maximo)
        {
            return BadRequest(ResponseData.Error($"Se admiten hasta {ContactosController.Maximo} contactos de emergencia."));
        }

        var apoderados = solicitud.Apoderados ?? [];
        if (await ValidarApoderadosAsync(apoderados, ct) is { } errorApoderados) return errorApoderados;
        await AvisarEdadMaximaAsync(datos.FechaNacimiento, avisos, ct);
        if (PedirConfirmacion(avisos) is { } confirmar) return confirmar;

        var beneficiario = new Beneficiario
        {
            Rut = rut,
            Nombres = datos.Nombres.Trim(),
            Apellidos = datos.Apellidos.Trim(),
            FechaNacimiento = datos.FechaNacimiento,
            Direccion = Limpio(datos.Direccion),
            UnidadId = datos.UnidadId,
            PatrullaId = datos.PatrullaId,
            FechaIngreso = datos.FechaIngreso ?? Hoy(),
            RegistroInstitucionalAnio = datos.RegistroInstitucionalAnio,
            Estado = EstadosBeneficiario.Activo,
        };
        db.Beneficiarios.Add(beneficiario);
        Registrar(beneficiario, TiposHistorial.Ingreso, beneficiario.FechaIngreso, null, beneficiario.UnidadId, null);

        // El primero queda como principal si no se marcó ninguno.
        var indicePrincipal = apoderados.ToList().FindIndex(a => a.EsPrincipal);
        if (indicePrincipal < 0) indicePrincipal = 0;
        for (var i = 0; i < apoderados.Count; i++)
        {
            var item = apoderados[i];
            var vinculo = new BeneficiarioApoderado
            {
                Beneficiario = beneficiario,
                Parentesco = item.Parentesco.Trim(),
                EsPrincipal = i == indicePrincipal,
            };
            if (item.ApoderadoId is { } apoderadoId)
            {
                vinculo.ApoderadoId = apoderadoId;
            }
            else
            {
                var nuevo = new Apoderado();
                ApoderadosController.Copiar(item.Nuevo!, nuevo, Rut.Normalizar(item.Nuevo!.Rut));
                vinculo.Apoderado = nuevo;
            }
            db.BeneficiarioApoderado.Add(vinculo);
        }

        foreach (var datosContacto in contactos)
        {
            var contacto = new ContactoEmergencia { Beneficiario = beneficiario };
            ContactosController.Copiar(datosContacto, contacto);
            db.ContactosEmergencia.Add(contacto);
        }

        if (solicitud.FichaMedica is { } datosFicha)
        {
            var ficha = new FichaMedica { Beneficiario = beneficiario };
            FichaMedicaController.Aplicar(ficha, datosFicha, cifrado, usuarioActual.Id);
            db.FichasMedicas.Add(ficha);
        }

        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Obtener), new { id = beneficiario.Id },
            ResponseData.Ok(await DetalleAsync(beneficiario.Id, ct), "Beneficiario inscrito."));
    }

    /// <summary>Cada apoderado es uno existente o uno nuevo; sin repetidos y sin RUT ya registrados.</summary>
    private async Task<IActionResult?> ValidarApoderadosAsync(IReadOnlyList<ApoderadoInscripcion> apoderados, CancellationToken ct)
    {
        if (apoderados.Any(a => (a.ApoderadoId is null) == (a.Nuevo is null)))
        {
            return BadRequest(ResponseData.Error("Cada apoderado debe ser uno ya registrado o uno nuevo."));
        }
        if (apoderados.Count(a => a.EsPrincipal) > 1)
        {
            return BadRequest(ResponseData.Error("Solo puede haber un apoderado principal."));
        }

        var existentes = apoderados.Where(a => a.ApoderadoId is not null).Select(a => a.ApoderadoId!.Value).ToList();
        if (existentes.Count != existentes.Distinct().Count())
        {
            return BadRequest(ResponseData.Error("Un apoderado está repetido."));
        }
        if (await db.Apoderados.CountAsync(a => existentes.Contains(a.Id), ct) != existentes.Count)
        {
            return BadRequest(ResponseData.Error("Uno de los apoderados elegidos no existe."));
        }

        var rutsNuevos = apoderados.Where(a => a.Nuevo is not null).Select(a => Rut.Normalizar(a.Nuevo!.Rut)).ToList();
        if (rutsNuevos.Count != rutsNuevos.Distinct().Count())
        {
            return BadRequest(ResponseData.Error("Hay dos apoderados nuevos con el mismo RUT."));
        }
        var yaRegistrado = await db.Apoderados.Where(a => rutsNuevos.Contains(a.Rut))
            .Select(a => a.Nombres + " " + a.Apellidos).FirstOrDefaultAsync(ct);
        if (yaRegistrado is not null)
        {
            return Conflict(ResponseData.Error($"Ya existe un apoderado con ese RUT ({yaRegistrado}). Elígelo de la lista en vez de crearlo."));
        }
        return null;
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Editar(long id, SolicitudBeneficiario solicitud, CancellationToken ct)
    {
        var beneficiario = await db.Beneficiarios.FindAsync([id], ct);
        if (beneficiario is null) return NoEncontrado();

        var rut = Rut.Normalizar(solicitud.Rut);
        if (ValidarFechas(solicitud) is { } errorFechas) return errorFechas;
        if (await db.Beneficiarios.AnyAsync(b => b.Id != id && b.Rut == rut, ct))
        {
            return Conflict(ResponseData.Error("Ya existe otro beneficiario con ese RUT."));
        }

        var cambiaUnidad = beneficiario.UnidadId != solicitud.UnidadId;
        var cambiaPatrulla = beneficiario.PatrullaId != solicitud.PatrullaId;
        if ((cambiaUnidad || cambiaPatrulla) && beneficiario.Estado == EstadosBeneficiario.Retirado)
        {
            return Conflict(ResponseData.Error("El beneficiario está retirado. Reingrésalo para asignarle otra unidad o patrulla."));
        }
        var avisos = new List<string>();
        if ((cambiaUnidad || cambiaPatrulla)
            && await ValidarUbicacionAsync(solicitud.UnidadId, solicitud.PatrullaId, avisos, ct, id) is { } errorUbicacion)
        {
            return errorUbicacion;
        }
        if (beneficiario.Estado == EstadosBeneficiario.Activo && beneficiario.FechaNacimiento != solicitud.FechaNacimiento)
        {
            await AvisarEdadMaximaAsync(solicitud.FechaNacimiento, avisos, ct);
        }
        if (PedirConfirmacion(avisos) is { } confirmar) return confirmar;

        if (cambiaUnidad)
        {
            Registrar(beneficiario, TiposHistorial.CambioUnidad, Hoy(), beneficiario.UnidadId, solicitud.UnidadId, null);
        }
        else if (cambiaPatrulla)
        {
            var nombres = await db.Patrullas.Where(p => p.Id == beneficiario.PatrullaId || p.Id == solicitud.PatrullaId)
                .ToDictionaryAsync(p => p.Id, p => p.Nombre, ct);
            var desde = beneficiario.PatrullaId is { } a && nombres.TryGetValue(a, out var na) ? na : "sin patrulla";
            var hacia = solicitud.PatrullaId is { } b && nombres.TryGetValue(b, out var nb) ? nb : "sin patrulla";
            Registrar(beneficiario, TiposHistorial.CambioPatrulla, Hoy(), beneficiario.UnidadId, beneficiario.UnidadId,
                $"De {desde} a {hacia}.");
        }

        beneficiario.Rut = rut;
        beneficiario.Nombres = solicitud.Nombres.Trim();
        beneficiario.Apellidos = solicitud.Apellidos.Trim();
        beneficiario.FechaNacimiento = solicitud.FechaNacimiento;
        beneficiario.Direccion = Limpio(solicitud.Direccion);
        beneficiario.UnidadId = solicitud.UnidadId;
        beneficiario.PatrullaId = solicitud.PatrullaId;
        if (solicitud.FechaIngreso is { } ingreso) beneficiario.FechaIngreso = ingreso;
        beneficiario.RegistroInstitucionalAnio = solicitud.RegistroInstitucionalAnio;
        await db.SaveChangesAsync(ct);

        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Datos del beneficiario actualizados."));
    }

    /// <summary>Retira al beneficiario del grupo (sus datos se conservan).</summary>
    [HttpPost("{id:long}/retirar")]
    public async Task<IActionResult> Retirar(long id, SolicitudMovimiento solicitud, CancellationToken ct)
    {
        var beneficiario = await db.Beneficiarios.FindAsync([id], ct);
        if (beneficiario is null) return NoEncontrado();
        if (beneficiario.Estado == EstadosBeneficiario.Retirado)
        {
            return Conflict(ResponseData.Error("El beneficiario ya está retirado."));
        }

        var fecha = solicitud.Fecha ?? Hoy();
        if (fecha > Hoy()) return BadRequest(ResponseData.Error("La fecha de retiro no puede ser futura."));

        beneficiario.Estado = EstadosBeneficiario.Retirado;
        Registrar(beneficiario, TiposHistorial.Retiro, fecha, beneficiario.UnidadId, null, Limpio(solicitud.Detalle));
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Beneficiario retirado."));
    }

    /// <summary>Reingresa a un beneficiario retirado, opcionalmente en otra unidad o patrulla.</summary>
    [HttpPost("{id:long}/reingresar")]
    public async Task<IActionResult> Reingresar(long id, SolicitudMovimiento solicitud, CancellationToken ct)
    {
        var beneficiario = await db.Beneficiarios.FindAsync([id], ct);
        if (beneficiario is null) return NoEncontrado();
        if (beneficiario.Estado == EstadosBeneficiario.Activo)
        {
            return Conflict(ResponseData.Error("El beneficiario ya está activo."));
        }

        var fecha = solicitud.Fecha ?? Hoy();
        if (fecha > Hoy()) return BadRequest(ResponseData.Error("La fecha de reingreso no puede ser futura."));

        var unidadId = solicitud.UnidadId ?? beneficiario.UnidadId;
        var patrullaId = solicitud.UnidadId is null ? solicitud.PatrullaId ?? beneficiario.PatrullaId : solicitud.PatrullaId;
        var avisos = new List<string>();
        if (await ValidarUbicacionAsync(unidadId, patrullaId, avisos, ct, id) is { } errorUbicacion) return errorUbicacion;
        await AvisarEdadMaximaAsync(beneficiario.FechaNacimiento, avisos, ct);
        if (PedirConfirmacion(avisos) is { } confirmar) return confirmar;

        Registrar(beneficiario, TiposHistorial.Reingreso, fecha, beneficiario.UnidadId, unidadId, Limpio(solicitud.Detalle));
        beneficiario.Estado = EstadosBeneficiario.Activo;
        beneficiario.UnidadId = unidadId;
        beneficiario.PatrullaId = patrullaId;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Beneficiario reingresado."));
    }

    /// <summary>Registra la Autorización de Uso de Imagen y Voz firmada (por defecto, hoy). Rige 12 meses por defecto.</summary>
    [HttpPost("{id:long}/autorizacion-imagen")]
    public async Task<IActionResult> RegistrarAutorizacionImagen(long id, SolicitudAutorizacionImagen solicitud, CancellationToken ct)
    {
        var beneficiario = await db.Beneficiarios.FindAsync([id], ct);
        if (beneficiario is null) return NoEncontrado();
        var fecha = solicitud.Fecha ?? Hoy();
        if (fecha > Hoy()) return BadRequest(ResponseData.Error("La fecha de la autorización no puede ser futura."));

        beneficiario.AutorizacionImagenFecha = fecha;
        beneficiario.AutorizacionImagenRevocadaEl = null;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Autorización de imagen y voz registrada."));
    }

    /// <summary>El apoderado retira la autorización: desde hoy no se pueden usar imágenes del beneficiario.</summary>
    [HttpPost("{id:long}/autorizacion-imagen/revocar")]
    public async Task<IActionResult> RevocarAutorizacionImagen(long id, CancellationToken ct)
    {
        var beneficiario = await db.Beneficiarios.FindAsync([id], ct);
        if (beneficiario is null) return NoEncontrado();
        if (beneficiario.AutorizacionImagenFecha is null || beneficiario.AutorizacionImagenRevocadaEl is not null)
        {
            return Conflict(ResponseData.Error("No hay una autorización vigente que revocar."));
        }

        beneficiario.AutorizacionImagenRevocadaEl = Hoy();
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DetalleAsync(id, ct), "Autorización de imagen y voz revocada."));
    }

    /// <summary>Movimientos del beneficiario, del más reciente al más antiguo.</summary>
    [HttpGet("{id:long}/historial")]
    public async Task<IActionResult> Historial(long id, CancellationToken ct)
    {
        if (!await db.Beneficiarios.AnyAsync(b => b.Id == id, ct)) return NoEncontrado();

        var movimientos = await db.HistorialBeneficiario.AsNoTracking()
            .Where(h => h.BeneficiarioId == id)
            .OrderByDescending(h => h.Fecha).ThenByDescending(h => h.Id)
            .ToListAsync(ct);

        var idsUnidades = movimientos.SelectMany(m => new[] { m.UnidadOrigenId, m.UnidadDestinoId })
            .OfType<long>().Distinct().ToList();
        var unidades = await db.Unidades.Where(u => idsUnidades.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Nombre, ct);
        var idsUsuarios = movimientos.Select(m => m.UsuarioId).OfType<long>().Distinct().ToList();
        var usuarios = await db.Users.Where(u => idsUsuarios.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Nombre, ct);

        var resultado = movimientos.Select(m => new MovimientoHistorial(
            m.Id, m.Tipo, m.Fecha,
            m.UnidadOrigenId is { } o ? unidades.GetValueOrDefault(o) : null,
            m.UnidadDestinoId is { } d ? unidades.GetValueOrDefault(d) : null,
            m.Detalle,
            m.UsuarioId is { } u ? usuarios.GetValueOrDefault(u) : null)).ToList();

        return Ok(ResponseData.Ok<IReadOnlyList<MovimientoHistorial>>(resultado));
    }

    private void Registrar(Beneficiario beneficiario, string tipo, DateOnly fecha, long? origen, long? destino, string? detalle) =>
        db.HistorialBeneficiario.Add(new HistorialBeneficiario
        {
            Beneficiario = beneficiario,
            Tipo = tipo,
            Fecha = fecha,
            UnidadOrigenId = origen,
            UnidadDestinoId = destino,
            Detalle = detalle,
            UsuarioId = usuarioActual.Id,
        });

    private async Task<BeneficiarioDetalle?> DetalleAsync(long id, CancellationToken ct)
    {
        var b = await db.Beneficiarios.AsNoTracking().Include(x => x.Unidad).Include(x => x.Patrulla).Include(x => x.FichaMedica)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (b is null) return null;

        var edad = Edad(b.FechaNacimiento, Hoy());
        var p = await parametros.ObtenerAsync(ct);
        return new BeneficiarioDetalle(b.Id, Rut.Formatear(b.Rut), b.Nombres, b.Apellidos, b.FechaNacimiento,
            edad, b.Direccion, b.UnidadId, b.Unidad.Nombre, b.Unidad.Rama, b.PatrullaId, b.Patrulla?.Nombre, b.Estado,
            b.FechaIngreso, b.RegistroInstitucionalAnio, p.AvisoEdad(edad), p.EstadoFicha(b.FichaMedica?.UpdatedAt),
            p.EstadoImagen(b.AutorizacionImagenFecha, b.AutorizacionImagenRevocadaEl, Hoy()),
            b.AutorizacionImagenFecha, b.AutorizacionImagenRevocadaEl)
        {
            PuedeVerFicha = await accesoFicha.NivelAsync(User, b.Id, b.UnidadId, ct) != AccesoFicha.Ninguno,
        };
    }

    /// <summary>
    /// La unidad debe existir y estar activa; la patrulla, si viene, debe ser de esa unidad y estar activa.
    /// Superar el cupo de la unidad o del subgrupo no bloquea: se agrega a los avisos para que la persona confirme.
    /// `beneficiarioId` excluye al propio beneficiario del conteo cuando se edita.
    /// </summary>
    private async Task<IActionResult?> ValidarUbicacionAsync(
        long unidadId, long? patrullaId, List<string> avisos, CancellationToken ct, long? beneficiarioId = null)
    {
        var unidad = await db.Unidades.AsNoTracking().FirstOrDefaultAsync(u => u.Id == unidadId, ct);
        if (unidad is null) return BadRequest(ResponseData.Error("Selecciona una unidad válida."));
        if (!(await alcance.ObtenerAsync(ct)).Incluye(unidadId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, ResponseData.Error("Solo puedes registrar beneficiarios en tu unidad."));
        }
        if (!unidad.Activa) return Conflict(ResponseData.Error("La unidad seleccionada está desactivada."));

        var p = await parametros.ObtenerAsync(ct);
        var activos = db.Beneficiarios.Where(b => b.Estado == EstadosBeneficiario.Activo && b.Id != beneficiarioId);
        var enUnidad = await activos.CountAsync(b => b.UnidadId == unidadId, ct);
        if (enUnidad >= p.MaximoUnidad(unidad.Rama))
        {
            avisos.Add($"{unidad.Nombre} ya tiene {enUnidad} beneficiarios activos y el tamaño sugerido para la unidad es {p.MaximoUnidad(unidad.Rama)}.");
        }

        if (patrullaId is { } idPatrulla)
        {
            var patrulla = await db.Patrullas.AsNoTracking().FirstOrDefaultAsync(x => x.Id == idPatrulla, ct);
            var subgrupo = Ramas.Subgrupo(unidad.Rama, p);
            if (patrulla is null || patrulla.UnidadId != unidadId)
            {
                return BadRequest(ResponseData.Error($"La {subgrupo.Nombre} no pertenece a la unidad seleccionada."));
            }
            if (!patrulla.Activa) return Conflict(ResponseData.Error($"La {subgrupo.Nombre} seleccionada está desactivada."));
            var integrantes = await activos.CountAsync(b => b.PatrullaId == idPatrulla, ct);
            if (integrantes >= subgrupo.Maximo)
            {
                avisos.Add($"La {subgrupo.Nombre} {patrulla.Nombre} ya tiene {integrantes} integrantes y el máximo es {subgrupo.Maximo}.");
            }
        }
        return null;
    }

    /// <summary>Fechas coherentes: nacimiento válido e ingreso ni futuro ni anterior al nacimiento.</summary>
    private BadRequestObjectResult? ValidarFechas(SolicitudBeneficiario solicitud)
    {
        var hoy = Hoy();
        if (solicitud.FechaNacimiento == default || solicitud.FechaNacimiento > hoy || solicitud.FechaNacimiento.Year < 1900)
        {
            return BadRequest(ResponseData.Error("Ingresa una fecha de nacimiento válida."));
        }
        if (solicitud.FechaIngreso is { } ingreso && (ingreso > hoy || ingreso < solicitud.FechaNacimiento))
        {
            return BadRequest(ResponseData.Error("La fecha de ingreso no puede ser futura ni anterior al nacimiento."));
        }
        return null;
    }

    /// <summary>Quien va a quedar activo con la edad máxima o más genera un aviso (el PGS no impide registrarlo).</summary>
    private async Task AvisarEdadMaximaAsync(DateOnly nacimiento, List<string> avisos, CancellationToken ct)
    {
        var edad = Edad(nacimiento, Hoy());
        var maxima = (await parametros.ObtenerAsync(ct)).EdadMaxima;
        if (edad >= maxima) avisos.Add($"Tiene {edad} años y la edad máxima para participar es {maxima}.");
    }

    /// <summary>Si hay avisos y la persona aún no los confirmó, responde 409 con ellos y no guarda.</summary>
    private ConflictObjectResult? PedirConfirmacion(IReadOnlyList<string> avisos) =>
        avisos.Count == 0 || ConfirmacionAvisos.Confirmado(Request)
            ? null
            : Conflict(ResponseData.ErrorConDatos("Revisa los avisos antes de guardar.", new AvisosPorConfirmar(true, avisos)));

    private NotFoundObjectResult NoEncontrado() => NotFound(ResponseData.Error("No se encontró el beneficiario."));

    private static string? Limpio(string? texto) => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    private static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Now);

    public static int Edad(DateOnly nacimiento, DateOnly hoy)
    {
        var edad = hoy.Year - nacimiento.Year;
        if (hoy < nacimiento.AddYears(edad)) edad--;
        return Math.Max(0, edad);
    }
}
