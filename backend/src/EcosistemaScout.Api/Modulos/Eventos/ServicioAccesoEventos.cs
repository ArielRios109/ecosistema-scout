using System.Security.Claims;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base;
using EcosistemaScout.Api.Modulos.Miembros;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Eventos;

/// <summary>
/// Qué eventos ve y cuáles puede crear o editar quien consulta.
/// </summary>
/// <param name="VeTodos">Ve los eventos de todas las unidades.</param>
/// <param name="Unidades">Si no ve todos: sus unidades (además de los eventos de grupo).</param>
/// <param name="GestionaGrupo">Crea y edita cualquier evento, también los de grupo.</param>
/// <param name="UnidadesQueGestiona">Unidades cuyos eventos puede crear y editar.</param>
/// <param name="SoloConfirmados">El apoderado no ve lo que aún está en preparación.</param>
public record AccesoEventos(bool VeTodos, IReadOnlyList<long> Unidades, bool GestionaGrupo,
    IReadOnlyList<long> UnidadesQueGestiona, bool SoloConfirmados)
{
    public bool PuedeCrear => GestionaGrupo || UnidadesQueGestiona.Count > 0;

    /// <summary>Edita el evento si es del alcance completo que gestiona (un RU no edita uno de grupo ni uno compartido con otra unidad).</summary>
    public bool PuedeEditar(bool deTodoElGrupo, IEnumerable<long> unidades) =>
        GestionaGrupo || (!deTodoElGrupo && unidades.All(UnidadesQueGestiona.Contains));

    public IQueryable<Evento> Filtrar(IQueryable<Evento> consulta)
    {
        if (SoloConfirmados) consulta = consulta.Where(e => e.Estado != EstadosEvento.Preparacion);
        if (VeTodos) return consulta;
        var unidades = Unidades;
        return consulta.Where(e => e.DeTodoElGrupo || e.Unidades.Any(u => unidades.Contains(u.UnidadId)));
    }
}

/// <summary>
/// Permisos de Eventos: RG, AG y administración crean y ven todo; RU y AU crean y editan los de su unidad y ven
/// también los de grupo; el apoderado ve los de grupo y los de las unidades de sus hijos; tesorería y la comisión
/// revisora solo consultan.
/// </summary>
public class ServicioAccesoEventos(AppDbContext db, IUsuarioActual usuarioActual, ServicioAlcance alcance, IHttpContextAccessor accesor)
{
    private AccesoEventos? _acceso;

    public async Task<AccesoEventos> ObtenerAsync(CancellationToken ct)
    {
        if (_acceso is not null) return _acceso;
        var usuario = accesor.HttpContext?.User ?? new ClaimsPrincipal();

        if (usuario.IsInRole(Roles.Administrador)) return _acceso = new(true, [], true, [], false);

        var dirigente = usuario.IsInRole(Roles.Dirigente) ? await alcance.ObtenerAsync(ct) : null;
        if (dirigente is { TodoElGrupo: true }) return _acceso = new(true, [], true, [], false);

        // Tesorería y comisión revisora: consultan todo, sin editar.
        if (usuario.IsInRole(Roles.Tesoreria) || usuario.IsInRole(Roles.Revisor))
        {
            return _acceso = new(true, [], false, dirigente?.Unidades ?? [], false);
        }

        var unidades = new HashSet<long>(dirigente?.Unidades ?? []);
        var esApoderado = usuario.IsInRole(Roles.Apoderado);
        if (esApoderado)
        {
            var usuarioId = usuarioActual.Id;
            var deSusHijos = await db.BeneficiarioApoderado.AsNoTracking()
                .Where(v => v.Apoderado.UsuarioId == usuarioId && usuarioId != null && v.Beneficiario.Estado == "activo")
                .Select(v => v.Beneficiario.UnidadId)
                .ToListAsync(ct);
            unidades.UnionWith(deSusHijos);
        }
        return _acceso = new(false, [.. unidades], false, dirigente?.Unidades ?? [], esApoderado && dirigente is null);
    }
}
