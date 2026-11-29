using System.Text.Json;
using EcosistemaScout.Api.Datos;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Base.Configuracion;

/// <summary>Tamaño orientativo de una unidad y de sus subgrupos (se usa para avisar, no para bloquear).</summary>
public record LimiteRama(string Rama, int Unidad, int Subgrupo);

/// <summary>
/// Reglas del PGS que cada grupo puede ajustar. Los tamaños por rama vienen de los manuales de rama (Bandada y Manada 24,
/// Compañía y Tropa 32, Avanzada y Clan 24; colonias y seisenas de 6, patrullas de 8, comunidades y equipos de 6).
/// Además: ficha médica de 3 meses, egreso a los 18, edad máxima de 21, autorización de imagen por 12 meses e
/// inscripción impaga con aviso a las 2 semanas.
/// </summary>
public record ParametrosGrupo(
    IReadOnlyList<LimiteRama> Limites,
    int MesesVigenciaFicha,
    int EdadEgreso,
    int EdadMaxima,
    int MesesVigenciaImagen,
    int SemanasInscripcionImpaga)
{
    public static IReadOnlyList<LimiteRama> LimitesPorDefecto { get; } =
    [
        new("golondrinas", 24, 6), new("lobatos", 24, 6), new("guias", 32, 8),
        new("scouts", 32, 8), new("pioneros", 24, 6), new("caminantes", 24, 6),
    ];

    public static ParametrosGrupo PorDefecto { get; } = new(LimitesPorDefecto, 3, 18, 21, 12, 2);

    public static ParametrosGrupo Desde(ConfiguracionGrupo c) => new(
        LeerLimites(c.LimitesPorRama), c.MesesVigenciaFicha,
        c.EdadEgreso, c.EdadMaxima, c.MesesVigenciaImagen, c.SemanasInscripcionImpaga);

    /// <summary>Los límites se guardan como JSON; si falta una rama, se usa el valor de su manual.</summary>
    public static IReadOnlyList<LimiteRama> LeerLimites(string? json)
    {
        var guardados = string.IsNullOrWhiteSpace(json) ? [] : JsonSerializer.Deserialize<List<LimiteRama>>(json, Json) ?? [];
        return [.. LimitesPorDefecto.Select(d => guardados.FirstOrDefault(g => g.Rama == d.Rama) ?? d)];
    }

    public static string EscribirLimites(IEnumerable<LimiteRama> limites) => JsonSerializer.Serialize(limites, Json);

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private LimiteRama Limite(string rama) => Limites.FirstOrDefault(l => l.Rama == rama) ?? new(rama, 32, 8);

    /// <summary>Tamaño orientativo de una unidad de la rama.</summary>
    public int MaximoUnidad(string rama) => Limite(rama).Unidad;

    /// <summary>Tamaño orientativo de un subgrupo de la rama (colonia, seisena, patrulla, comunidad o equipo).</summary>
    public int MaximoSubgrupo(string rama) => Limite(rama).Subgrupo;

    /// <summary>"egreso" desde la edad de egreso, "edad-maxima" desde la edad máxima, null si no hay aviso.</summary>
    public string? AvisoEdad(int edad) => edad >= EdadMaxima ? "edad-maxima" : edad >= EdadEgreso ? "egreso" : null;

    /// <summary>"sin-ficha", "desactualizada" o "al-dia" según la fecha del último cambio de la ficha médica.</summary>
    public string EstadoFicha(DateTime? actualizada) =>
        actualizada is null ? "sin-ficha" : actualizada < LimiteFicha ? "desactualizada" : "al-dia";

    /// <summary>Fichas modificadas antes de esta fecha están desactualizadas.</summary>
    public DateTime LimiteFicha => DateTime.UtcNow.AddMonths(-MesesVigenciaFicha);

    /// <summary>Los certificados de inhabilidades y antecedentes se piden cada semestre (Art. 71).</summary>
    public const int MesesVigenciaCertificados = 6;

    /// <summary>"sin-autorizacion", "revocada", "vencida" o "vigente".</summary>
    public string EstadoImagen(DateOnly? fecha, DateOnly? revocadaEl, DateOnly hoy) =>
        revocadaEl is not null ? "revocada"
        : fecha is null ? "sin-autorizacion"
        : fecha.Value.AddMonths(MesesVigenciaImagen) < hoy ? "vencida"
        : "vigente";

    /// <summary>"sin-registrar", "vencido", "por-vencer" (30 días o menos) o "al-dia", según el certificado más antiguo.</summary>
    public static string EstadoCertificados(DateOnly? inhabilidades, DateOnly? antecedentes, DateOnly hoy)
    {
        if (inhabilidades is null || antecedentes is null) return "sin-registrar";
        var vence = (inhabilidades < antecedentes ? inhabilidades.Value : antecedentes.Value).AddMonths(MesesVigenciaCertificados);
        return vence < hoy ? "vencido" : vence <= hoy.AddDays(30) ? "por-vencer" : "al-dia";
    }
}

/// <summary>Entrega los parámetros del grupo, leídos una sola vez por petición.</summary>
public class ServicioParametros(AppDbContext db)
{
    private ParametrosGrupo? _parametros;

    public async Task<ParametrosGrupo> ObtenerAsync(CancellationToken ct = default)
    {
        if (_parametros is not null) return _parametros;
        var configuracion = await db.ConfiguracionGrupo.AsNoTracking().OrderBy(c => c.Id).FirstOrDefaultAsync(ct);
        return _parametros = configuracion is null ? ParametrosGrupo.PorDefecto : ParametrosGrupo.Desde(configuracion);
    }
}
