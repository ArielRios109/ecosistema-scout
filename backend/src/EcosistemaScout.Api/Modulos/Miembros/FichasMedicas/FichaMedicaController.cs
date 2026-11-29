using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using EcosistemaScout.Api.Modulos.Base.Configuracion;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

/// <summary>Ficha médica descifrada. Si el beneficiario aún no tiene ficha, Existe es false y los campos vienen vacíos.</summary>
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
}

public record SolicitudFichaMedica(
    [MaxLength(40, ErrorMessage = "La previsión admite hasta 40 caracteres.")] string? Prevision,
    [RegularExpression("^(?i)(A|B|AB|O)[+-]$", ErrorMessage = "El grupo sanguíneo no es válido (ej.: O+, AB-).")] string? GrupoSanguineo,
    [MaxLength(1000, ErrorMessage = "Las alergias admiten hasta 1000 caracteres.")] string? Alergias,
    [MaxLength(1000, ErrorMessage = "Las enfermedades admiten hasta 1000 caracteres.")] string? Enfermedades,
    [MaxLength(1000, ErrorMessage = "Los medicamentos admiten hasta 1000 caracteres.")] string? Medicamentos,
    [MaxLength(1000, ErrorMessage = "Las restricciones alimentarias admiten hasta 1000 caracteres.")] string? RestriccionesAlimentarias,
    [MaxLength(1000, ErrorMessage = "Las necesidades emocionales admiten hasta 1000 caracteres.")] string? NecesidadesEmocionales);

/// <summary>
/// Ficha médica y de necesidades emocionales del beneficiario, con mínimo acceso (ver <see cref="ServicioAccesoFicha"/>).
/// Los datos se guardan cifrados, se registra quién la modificó por última vez y cada lectura queda en la bitácora.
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
        if (await RevisarAccesoAsync(beneficiarioId, AccesoFicha.Lectura, ct) is { } sinAcceso) return sinAcceso;

        var dto = await DtoAsync(beneficiarioId, ct);
        if (dto.Existe)
        {
            var fichaId = await db.FichasMedicas.Where(f => f.BeneficiarioId == beneficiarioId).Select(f => f.Id).FirstAsync(ct);
            await acceso.RegistrarLecturaAsync(fichaId, ct);
        }
        return Ok(ResponseData.Ok(dto));
    }

    /// <summary>Crea o actualiza la ficha médica.</summary>
    [HttpPut]
    public async Task<IActionResult> Guardar(long beneficiarioId, SolicitudFichaMedica solicitud, CancellationToken ct)
    {
        if (await RevisarAccesoAsync(beneficiarioId, AccesoFicha.Edicion, ct) is { } sinAcceso) return sinAcceso;

        var ficha = await db.FichasMedicas.FirstOrDefaultAsync(f => f.BeneficiarioId == beneficiarioId, ct);
        if (ficha is null)
        {
            ficha = new FichaMedica { BeneficiarioId = beneficiarioId };
            db.FichasMedicas.Add(ficha);
        }

        Aplicar(ficha, solicitud, cifrado, usuarioActual.Id);
        await db.SaveChangesAsync(ct);

        return Ok(ResponseData.Ok(await DtoAsync(beneficiarioId, ct), "Ficha médica guardada."));
    }

    /// <summary>404 si el beneficiario no existe; 403 si la persona no tiene el acceso mínimo que pide la operación.</summary>
    private async Task<IActionResult?> RevisarAccesoAsync(long beneficiarioId, AccesoFicha requerido, CancellationToken ct)
    {
        var unidadId = await db.Beneficiarios.Where(b => b.Id == beneficiarioId).Select(b => (long?)b.UnidadId).FirstOrDefaultAsync(ct);
        if (unidadId is null) return BeneficiarioNoEncontrado();
        var nivel = await acceso.NivelAsync(User, beneficiarioId, unidadId.Value, ct);
        if (nivel >= requerido) return null;
        var mensaje = nivel == AccesoFicha.Lectura
            ? "Puedes ver la ficha médica, pero no modificarla."
            : "La ficha médica solo la ven la administración, el Responsable de Grupo, los dirigentes de su unidad y sus apoderados.";
        return StatusCode(StatusCodes.Status403Forbidden, ResponseData.Error(mensaje));
    }

    /// <summary>Cifra y copia los datos en la ficha (también lo usa la inscripción de beneficiarios).</summary>
    internal static void Aplicar(FichaMedica ficha, SolicitudFichaMedica solicitud, CifradoFichaMedica cifrado, long? usuarioId)
    {
        ficha.Prevision = cifrado.Cifrar(solicitud.Prevision);
        ficha.GrupoSanguineo = cifrado.Cifrar(solicitud.GrupoSanguineo?.ToUpperInvariant());
        ficha.Alergias = cifrado.Cifrar(solicitud.Alergias);
        ficha.Enfermedades = cifrado.Cifrar(solicitud.Enfermedades);
        ficha.Medicamentos = cifrado.Cifrar(solicitud.Medicamentos);
        ficha.RestriccionesAlimentarias = cifrado.Cifrar(solicitud.RestriccionesAlimentarias);
        ficha.NecesidadesEmocionales = cifrado.Cifrar(solicitud.NecesidadesEmocionales);
        ficha.ActualizadoPor = usuarioId;
    }

    private async Task<FichaMedicaDto> DtoAsync(long beneficiarioId, CancellationToken ct)
    {
        var ficha = await db.FichasMedicas.AsNoTracking().FirstOrDefaultAsync(f => f.BeneficiarioId == beneficiarioId, ct);
        if (ficha is null) return new FichaMedicaDto(false, null, null, null, null, null, null, null, null, null);

        var autor = ficha.ActualizadoPor is { } id
            ? await db.Users.Where(u => u.Id == id).Select(u => u.Nombre).FirstOrDefaultAsync(ct)
            : null;
        return new FichaMedicaDto(true,
            cifrado.Descifrar(ficha.Prevision),
            cifrado.Descifrar(ficha.GrupoSanguineo),
            cifrado.Descifrar(ficha.Alergias),
            cifrado.Descifrar(ficha.Enfermedades),
            cifrado.Descifrar(ficha.Medicamentos),
            cifrado.Descifrar(ficha.RestriccionesAlimentarias),
            cifrado.Descifrar(ficha.NecesidadesEmocionales),
            ficha.UpdatedAt,
            autor)
        {
            Desactualizada = (await parametros.ObtenerAsync(ct)).EstadoFicha(ficha.UpdatedAt) == "desactualizada",
        };
    }

    private NotFoundObjectResult BeneficiarioNoEncontrado() => NotFound(ResponseData.Error("No se encontró el beneficiario."));
}
