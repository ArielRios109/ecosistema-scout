using System.Security.Claims;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

public enum AccesoFicha { Ninguno, Lectura, Edicion }

/// <summary>
/// Mínimo acceso a la ficha médica (PGS, sección de seguridad): la ven y editan administración, el Responsable de Grupo
/// y los voluntarios con un cargo vigente en la unidad del beneficiario; el apoderado ve la de sus hijos.
/// Tesorería, la comisión revisora y los dirigentes de otras unidades no la ven.
/// </summary>
public class ServicioAccesoFicha(AppDbContext db, IUsuarioActual usuarioActual)
{
    /// <summary>Cargo que ve todo el grupo (el nombre se compara sin mayúsculas).</summary>
    public const string ResponsableDeGrupo = "responsable de grupo";

    public async Task<AccesoFicha> NivelAsync(ClaimsPrincipal usuario, long beneficiarioId, long unidadId, CancellationToken ct)
    {
        if (usuario.IsInRole(Roles.Administrador)) return AccesoFicha.Edicion;
        if (usuarioActual.Id is not { } id) return AccesoFicha.Ninguno;

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var tieneCargo = await db.CargosVoluntario.AnyAsync(c =>
            c.Voluntario.UsuarioId == id
            && c.FechaInicio <= hoy && (c.FechaTermino == null || c.FechaTermino >= hoy)
            && (c.UnidadId == unidadId || c.Cargo.ToLower() == ResponsableDeGrupo), ct);
        if (tieneCargo) return AccesoFicha.Edicion;

        var esSuApoderado = await db.BeneficiarioApoderado.AnyAsync(v =>
            v.BeneficiarioId == beneficiarioId && v.Apoderado.UsuarioId == id, ct);
        return esSuApoderado ? AccesoFicha.Lectura : AccesoFicha.Ninguno;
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
