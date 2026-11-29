using System.Security.Claims;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros;

/// <summary>
/// Qué parte del grupo ve quien hace la petición. El alcance por unidad aplica a los dirigentes: con un cargo de grupo
/// (RG, AG, Secretaría del Consejo) ven todo; si no, solo las unidades donde tienen un cargo vigente de dirigente (RU, AU).
/// Administración ve todo, y los demás roles (tesorería, revisor) ya quedan limitados por las políticas de cada módulo.
/// </summary>
/// <param name="TodoElGrupo">Sin restricción de unidad.</param>
/// <param name="Unidades">Unidades visibles cuando no ve todo el grupo (puede estar vacía).</param>
public record Alcance(bool TodoElGrupo, IReadOnlyList<long> Unidades)
{
    public bool Incluye(long unidadId) => TodoElGrupo || Unidades.Contains(unidadId);

    public IQueryable<Beneficiario> Filtrar(IQueryable<Beneficiario> consulta) =>
        TodoElGrupo ? consulta : consulta.Where(b => Unidades.Contains(b.UnidadId));
}

/// <summary>
/// Calcula el alcance a partir de los cargos vigentes del voluntario vinculado a la cuenta. Como se calcula en cada
/// petición, cuando un cargo termina el acceso se pierde solo. Se calcula una vez por petición.
/// </summary>
public class ServicioAlcance(AppDbContext db, IUsuarioActual usuarioActual, IHttpContextAccessor accesor)
{
    private Alcance? _alcance;

    public async Task<Alcance> ObtenerAsync(CancellationToken ct = default)
    {
        if (_alcance is not null) return _alcance;
        var usuario = accesor.HttpContext?.User ?? new ClaimsPrincipal();
        if (usuario.IsInRole(Roles.Administrador) || !usuario.IsInRole(Roles.Dirigente)) return _alcance = new Alcance(true, []);

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var usuarioId = usuarioActual.Id;
        var cargos = await db.CargosVoluntario.AsNoTracking()
            .Where(c => c.Voluntario.UsuarioId == usuarioId && usuarioId != null
                && c.FechaInicio <= hoy && (c.FechaTermino == null || c.FechaTermino >= hoy))
            .Select(c => new { c.TipoCargo.VeTodoElGrupo, c.TipoCargo.EsDirigente, c.UnidadId })
            .ToListAsync(ct);

        if (cargos.Any(c => c.VeTodoElGrupo)) return _alcance = new Alcance(true, []);
        var unidades = cargos.Where(c => c.EsDirigente && c.UnidadId != null).Select(c => c.UnidadId!.Value).Distinct().ToList();
        return _alcance = new Alcance(false, unidades);
    }
}
