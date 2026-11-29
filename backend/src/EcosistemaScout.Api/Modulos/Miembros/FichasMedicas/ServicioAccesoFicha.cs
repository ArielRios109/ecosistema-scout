using System.Security.Claims;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

public enum AccesoFicha { Ninguno, Lectura, Edicion }

/// <summary>Qué puede hacer la persona con la ficha de un beneficiario.</summary>
/// <param name="EsApoderado">La edita como apoderado: al guardar debe dar su consentimiento ("doy fe y autorizo").</param>
/// <param name="PuedeRevisar">Puede marcarla como revisada (RG, AG, o RU y AU de la unidad).</param>
public record PermisoFicha(AccesoFicha Nivel, bool EsApoderado, bool PuedeRevisar)
{
    public static PermisoFicha Ninguno { get; } = new(AccesoFicha.Ninguno, false, false);
}

/// <summary>
/// Acceso a la ficha médica según el PGS: solo la ven el apoderado correspondiente, el Responsable y el Asistente de
/// Grupo, y el Responsable y los Asistentes de la unidad del beneficiario (más la cuenta de administración técnica).
/// La Secretaría del Consejo administra Talí, pero no ve datos de salud. Tampoco la ven tesorería, la comisión revisora
/// ni los dirigentes de otras unidades.
/// </summary>
public class ServicioAccesoFicha(AppDbContext db, IUsuarioActual usuarioActual)
{
    /// <summary>Compatibilidad con quien solo necesita el nivel.</summary>
    public async Task<AccesoFicha> NivelAsync(ClaimsPrincipal usuario, long beneficiarioId, long unidadId, CancellationToken ct) =>
        (await PermisoAsync(usuario, beneficiarioId, unidadId, ct)).Nivel;

    public async Task<PermisoFicha> PermisoAsync(ClaimsPrincipal usuario, long beneficiarioId, long unidadId, CancellationToken ct)
    {
        if (usuarioActual.Id is not { } id) return PermisoFicha.Ninguno;

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var cargos = await db.CargosVoluntario.AsNoTracking()
            .Where(c => c.Voluntario.UsuarioId == id && c.FechaInicio <= hoy && (c.FechaTermino == null || c.FechaTermino >= hoy))
            .Select(c => new { c.TipoCargoId, c.TipoCargo.EsDirigente, c.UnidadId })
            .ToListAsync(ct);

        var dirigeElGrupo = cargos.Any(c => c.TipoCargoId is TiposCargo.ResponsableGrupo or TiposCargo.AsistenteGrupo);
        var dirigeLaUnidad = cargos.Any(c => c.EsDirigente && c.UnidadId == unidadId);
        if (dirigeElGrupo || dirigeLaUnidad) return new(AccesoFicha.Edicion, false, true);

        // La administración técnica la ve, salvo que esa cuenta sea la de la Secretaría del Consejo (administra sin datos sensibles).
        var esSecretaria = cargos.Any(c => c.TipoCargoId == TiposCargo.SecretariaConsejo);
        if (usuario.IsInRole(Roles.Administrador) && !esSecretaria) return new(AccesoFicha.Edicion, false, true);

        var esSuApoderado = await db.BeneficiarioApoderado.AnyAsync(v =>
            v.BeneficiarioId == beneficiarioId && v.Apoderado.UsuarioId == id, ct);
        return esSuApoderado ? new(AccesoFicha.Edicion, true, false) : PermisoFicha.Ninguno;
    }

    /// <summary>Deja en la bitácora que alguien leyó una ficha médica (los cambios ya los registra el interceptor).</summary>
    public async Task RegistrarLecturaAsync(long fichaId, CancellationToken ct)
    {
        db.Bitacora.Add(new Bitacora
        {
            UsuarioId = usuarioActual.Id,
            Accion = "leer",
            Entidad = "fichas_medicas",
            EntidadId = fichaId,
            Ip = usuarioActual.Ip,
            CreatedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync(ct);
    }
}
