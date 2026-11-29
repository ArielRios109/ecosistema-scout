using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Configuracion;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

/// <summary>Contacto de emergencia tal como aparece en la ficha (vienen de Miembros).</summary>
public record ContactoFicha(string Nombre, string? Parentesco, string Telefono);

/// <summary>Datos personales y de grupo que la ficha muestra desde Talí, sin pedirlos de nuevo.</summary>
public record EncabezadoFicha(
    string Nombre, string Rut, DateOnly FechaNacimiento, int Edad, string Grupo, string Rama, string Unidad,
    string? Zona, string? Distrito, IReadOnlyList<ContactoFicha> Contactos);

/// <summary>
/// Ficha médica descifrada. Si el beneficiario aún no tiene ficha, Existe es false. Los campos sueltos son el resumen
/// que más se consulta en una emergencia; Formulario trae la ficha completa con el formato oficial de la AGSCH.
/// </summary>
public record FichaMedicaDto(
    bool Existe,
    string? Prevision,
    string? GrupoSanguineo,
    string? Alergias,
    string? Enfermedades,
    string? Medicamentos,
    string? RestriccionesAlimentarias,
    string? NecesidadesEmocionales,
    DateTime? ActualizadaEl,
    string? ActualizadaPor)
{
    /// <summary>Pasó la vigencia configurada desde el último cambio (3 meses por defecto).</summary>
    public bool Desactualizada { get; init; }
    public FichaAgsch? Formulario { get; init; }
    public EncabezadoFicha? Encabezado { get; init; }
    public DateTime? ConsentimientoEl { get; init; }
    public string? ConsentimientoPor { get; init; }
    public DateTime? RevisadaEl { get; init; }
    public string? RevisadaPor { get; init; }
    /// <summary>Quien consulta la puede modificar.</summary>
    public bool PuedeEditar { get; init; }
    /// <summary>Quien consulta es su apoderado: al guardar debe dar su consentimiento.</summary>
    public bool EsApoderado { get; init; }
    /// <summary>Quien consulta la puede marcar como revisada.</summary>
    public bool PuedeRevisar { get; init; }
}

/// <summary>
/// Guarda la ficha. Se puede enviar la ficha completa (Formulario) o solo los campos sueltos, como hace la inscripción.
/// Si la guarda el apoderado, debe marcar Consentimiento ("doy fe y autorizo"), como en el formato en papel.
/// </summary>
public record SolicitudFichaMedica(
    [MaxLength(40, ErrorMessage = "La previsión admite hasta 40 caracteres.")] string? Prevision,
    [RegularExpression("^(?i)(A|B|AB|O)[+-]$", ErrorMessage = "El grupo sanguíneo no es válido (ej.: O+, AB-).")] string? GrupoSanguineo,
    [MaxLength(1000, ErrorMessage = "Las alergias admiten hasta 1000 caracteres.")] string? Alergias,
    [MaxLength(1000, ErrorMessage = "Las enfermedades admiten hasta 1000 caracteres.")] string? Enfermedades,
    [MaxLength(1000, ErrorMessage = "Los medicamentos admiten hasta 1000 caracteres.")] string? Medicamentos,
    [MaxLength(1000, ErrorMessage = "Las restricciones alimentarias admiten hasta 1000 caracteres.")] string? RestriccionesAlimentarias,
    [MaxLength(1000, ErrorMessage = "Las necesidades emocionales admiten hasta 1000 caracteres.")] string? NecesidadesEmocionales,
    FichaAgsch? Formulario = null,
    bool Consentimiento = false);

/// <summary>
/// Ficha Médica y de Necesidades Emocionales del beneficiario, con el formato oficial de la AGSCH y acceso restringido
/// (ver <see cref="ServicioAccesoFicha"/>). Se guarda cifrada, registra quién la modificó, el consentimiento del apoderado
/// y la revisión del dirigente, y cada lectura queda en la bitácora.
/// </summary>
[ApiController]
[Route("api/miembros/beneficiarios/{beneficiarioId:long}/ficha-medica")]
[Authorize]
public class FichaMedicaController(
    AppDbContext db, CifradoFichaMedica cifrado, IUsuarioActual usuarioActual, ServicioParametros parametros,
    ServicioAccesoFicha acceso) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Obtener(long beneficiarioId, CancellationToken ct)
    {
        var (permiso, sinAcceso) = await RevisarAccesoAsync(beneficiarioId, AccesoFicha.Lectura, ct);
        if (sinAcceso is not null) return sinAcceso;

        var dto = await DtoAsync(beneficiarioId, permiso, ct);
        if (dto.Existe)
        {
            var fichaId = await db.FichasMedicas.Where(f => f.BeneficiarioId == beneficiarioId).Select(f => f.Id).FirstAsync(ct);
            await acceso.RegistrarLecturaAsync(fichaId, ct);
        }
        return Ok(ResponseData.Ok(dto));
    }

    /// <summary>Crea o actualiza la ficha médica. Cualquier cambio deja la ficha pendiente de una nueva revisión.</summary>
    [HttpPut]
    public async Task<IActionResult> Guardar(long beneficiarioId, SolicitudFichaMedica solicitud, CancellationToken ct)
    {
        var (permiso, sinAcceso) = await RevisarAccesoAsync(beneficiarioId, AccesoFicha.Edicion, ct);
        if (sinAcceso is not null) return sinAcceso;
        if (solicitud.Formulario is { } formulario && FormatoFichaAgsch.Validar(formulario) is { Count: > 0 } errores)
        {
            return BadRequest(ResponseData.Error(errores[0], errores));
        }
        if (permiso.EsApoderado && !solicitud.Consentimiento)
        {
            return BadRequest(ResponseData.Error("Para guardar, confirma que la información es real y autoriza su uso."));
        }

        var ficha = await db.FichasMedicas.FirstOrDefaultAsync(f => f.BeneficiarioId == beneficiarioId, ct);
        if (ficha is null)
        {
            ficha = new FichaMedica { BeneficiarioId = beneficiarioId };
            db.FichasMedicas.Add(ficha);
        }

        Aplicar(ficha, solicitud, cifrado, usuarioActual.Id);
        if (permiso.EsApoderado)
        {
            ficha.ConsentimientoEl = DateTime.UtcNow;
            ficha.ConsentimientoPor = usuarioActual.Id;
        }
        await db.SaveChangesAsync(ct);

        return Ok(ResponseData.Ok(await DtoAsync(beneficiarioId, permiso, ct), "Ficha médica guardada."));
    }

    /// <summary>El RU, un AU, el RG o el AG revisa la ficha (reemplaza la firma del dirigente responsable).</summary>
    [HttpPost("revisar")]
    public async Task<IActionResult> Revisar(long beneficiarioId, CancellationToken ct)
    {
        var (permiso, sinAcceso) = await RevisarAccesoAsync(beneficiarioId, AccesoFicha.Lectura, ct);
        if (sinAcceso is not null) return sinAcceso;
        if (!permiso.PuedeRevisar)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ResponseData.Error("La revisión la hace el Responsable o un Asistente de la unidad, o el Responsable o Asistente de Grupo."));
        }

        var ficha = await db.FichasMedicas.FirstOrDefaultAsync(f => f.BeneficiarioId == beneficiarioId, ct);
        if (ficha is null) return Conflict(ResponseData.Error("El beneficiario aún no tiene ficha médica."));

        ficha.RevisadaEl = DateTime.UtcNow;
        ficha.RevisadaPor = usuarioActual.Id;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await DtoAsync(beneficiarioId, permiso, ct), "Ficha médica revisada."));
    }

    /// <summary>404 si el beneficiario no existe; 403 si la persona no tiene el acceso que pide la operación.</summary>
    private async Task<(PermisoFicha Permiso, IActionResult? Error)> RevisarAccesoAsync(
        long beneficiarioId, AccesoFicha requerido, CancellationToken ct)
    {
        var unidadId = await db.Beneficiarios.Where(b => b.Id == beneficiarioId).Select(b => (long?)b.UnidadId).FirstOrDefaultAsync(ct);
        if (unidadId is null) return (PermisoFicha.Ninguno, NotFound(ResponseData.Error("No se encontró el beneficiario.")));
        var permiso = await acceso.PermisoAsync(User, beneficiarioId, unidadId.Value, ct);
        if (permiso.Nivel >= requerido) return (permiso, null);
        return (permiso, StatusCode(StatusCodes.Status403Forbidden, ResponseData.Error(
            "La ficha médica solo la ven su apoderado, el Responsable y el Asistente de Grupo, y el Responsable y los Asistentes de su unidad.")));
    }

    /// <summary>
    /// Cifra y copia los datos en la ficha (también lo usa la inscripción). La ficha completa se guarda como JSON cifrado
    /// y su resumen en las columnas de siempre; si solo llegan los campos sueltos, se arma la ficha completa con ellos.
    /// Un cambio de contenido deja la revisión pendiente.
    /// </summary>
    internal static void Aplicar(FichaMedica ficha, SolicitudFichaMedica solicitud, CifradoFichaMedica cifrado, long? usuarioId)
    {
        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var formulario = solicitud.Formulario is { } f
            ? f with { FechaLlenado = f.FechaLlenado ?? hoy, GrupoSanguineo = f.GrupoSanguineo?.ToUpperInvariant() }
            : FormatoFichaAgsch.DesdeCampos(solicitud.Prevision, solicitud.GrupoSanguineo, solicitud.Alergias, solicitud.Enfermedades,
                solicitud.Medicamentos, solicitud.RestriccionesAlimentarias, solicitud.NecesidadesEmocionales, hoy);
        var resumen = FormatoFichaAgsch.Resumen(formulario);

        var anterior = ficha.Formulario is null ? null : cifrado.Descifrar(ficha.Formulario);
        var nuevo = FormatoFichaAgsch.Serializar(formulario);
        ficha.Formulario = cifrado.Cifrar(nuevo);
        ficha.Prevision = cifrado.Cifrar(resumen.Prevision);
        ficha.GrupoSanguineo = cifrado.Cifrar(resumen.GrupoSanguineo);
        ficha.Alergias = cifrado.Cifrar(resumen.Alergias);
        ficha.Enfermedades = cifrado.Cifrar(resumen.Enfermedades);
        ficha.Medicamentos = cifrado.Cifrar(resumen.Medicamentos);
        ficha.RestriccionesAlimentarias = cifrado.Cifrar(resumen.Restricciones);
        ficha.NecesidadesEmocionales = cifrado.Cifrar(resumen.NecesidadesEmocionales);
        ficha.ActualizadoPor = usuarioId;
        if (anterior != nuevo)
        {
            ficha.RevisadaEl = null;
            ficha.RevisadaPor = null;
        }
    }

    private async Task<FichaMedicaDto> DtoAsync(long beneficiarioId, PermisoFicha permiso, CancellationToken ct)
    {
        var encabezado = await EncabezadoAsync(beneficiarioId, ct);
        var ficha = await db.FichasMedicas.AsNoTracking().FirstOrDefaultAsync(f => f.BeneficiarioId == beneficiarioId, ct);
        if (ficha is null)
        {
            return new FichaMedicaDto(false, null, null, null, null, null, null, null, null, null)
            {
                Encabezado = encabezado,
                PuedeEditar = permiso.Nivel == AccesoFicha.Edicion,
                EsApoderado = permiso.EsApoderado,
                PuedeRevisar = permiso.PuedeRevisar,
            };
        }

        var ids = new[] { ficha.ActualizadoPor, ficha.ConsentimientoPor, ficha.RevisadaPor }.OfType<long>().Distinct().ToList();
        var nombres = await db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Nombre, ct);
        string? Nombre(long? id) => id is { } x ? nombres.GetValueOrDefault(x) : null;

        var formulario = FormatoFichaAgsch.Deserializar(cifrado.Descifrar(ficha.Formulario));
        return new FichaMedicaDto(true,
            cifrado.Descifrar(ficha.Prevision),
            cifrado.Descifrar(ficha.GrupoSanguineo),
            cifrado.Descifrar(ficha.Alergias),
            cifrado.Descifrar(ficha.Enfermedades),
            cifrado.Descifrar(ficha.Medicamentos),
            cifrado.Descifrar(ficha.RestriccionesAlimentarias),
            cifrado.Descifrar(ficha.NecesidadesEmocionales),
            ficha.UpdatedAt,
            Nombre(ficha.ActualizadoPor))
        {
            Desactualizada = (await parametros.ObtenerAsync(ct)).EstadoFicha(ficha.UpdatedAt) == "desactualizada",
            Formulario = formulario,
            Encabezado = encabezado,
            ConsentimientoEl = ficha.ConsentimientoEl,
            ConsentimientoPor = Nombre(ficha.ConsentimientoPor),
            RevisadaEl = ficha.RevisadaEl,
            RevisadaPor = Nombre(ficha.RevisadaPor),
            PuedeEditar = permiso.Nivel == AccesoFicha.Edicion,
            EsApoderado = permiso.EsApoderado,
            PuedeRevisar = permiso.PuedeRevisar,
        };
    }

    private async Task<EncabezadoFicha> EncabezadoAsync(long beneficiarioId, CancellationToken ct)
    {
        var b = await db.Beneficiarios.AsNoTracking()
            .Where(x => x.Id == beneficiarioId)
            .Select(x => new { x.Nombres, x.Apellidos, x.Rut, x.FechaNacimiento, Unidad = x.Unidad.Nombre, x.Unidad.Rama })
            .FirstAsync(ct);
        var grupo = await db.ConfiguracionGrupo.AsNoTracking().OrderBy(c => c.Id)
            .Select(c => new { c.NombreGrupo, c.Zona, c.Distrito }).FirstOrDefaultAsync(ct);
        var contactos = await db.ContactosEmergencia.AsNoTracking()
            .Where(c => c.BeneficiarioId == beneficiarioId).OrderBy(c => c.Id)
            .Select(c => new ContactoFicha(c.Nombre, c.Parentesco, c.Telefono)).ToListAsync(ct);
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var edad = hoy.Year - b.FechaNacimiento.Year - (hoy < b.FechaNacimiento.AddYears(hoy.Year - b.FechaNacimiento.Year) ? 1 : 0);
        return new EncabezadoFicha($"{b.Nombres} {b.Apellidos}", Rut.Formatear(b.Rut), b.FechaNacimiento, edad,
            grupo?.NombreGrupo ?? "Grupo scout", b.Rama, b.Unidad, grupo?.Zona, grupo?.Distrito, contactos);
    }
}
