using EcosistemaScout.Api.Datos;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Base.Configuracion;

/// <summary>
/// Reglas del PGS que cada grupo puede ajustar. Los valores por defecto son los del documento:
/// 32 por unidad, 6 por seisena, 8 por patrulla, comunidad o equipo, ficha médica de 3 meses, egreso a los 18,
/// edad máxima de 21, autorización de imagen por 12 meses e inscripción impaga con aviso a las 2 semanas.
/// </summary>
public record ParametrosGrupo(
    int MaximoPorUnidad,
    int MaximoSeisena,
    int MaximoPatrulla,
    int MesesVigenciaFicha,
    int EdadEgreso,
    int EdadMaxima,
    int MesesVigenciaImagen,
    int SemanasInscripcionImpaga)
{
    public static ParametrosGrupo PorDefecto { get; } = new(32, 6, 8, 3, 18, 21, 12, 2);

    public static ParametrosGrupo Desde(ConfiguracionGrupo c) => new(
        c.MaximoPorUnidad, c.MaximoSeisena, c.MaximoPatrulla, c.MesesVigenciaFicha,
        c.EdadEgreso, c.EdadMaxima, c.MesesVigenciaImagen, c.SemanasInscripcionImpaga);

    /// <summary>Máximo de integrantes del subgrupo de una rama: seisenas por un lado; patrullas, comunidades y equipos por otro.</summary>
    public int MaximoSubgrupo(string rama) => rama is "golondrinas" or "lobatos" ? MaximoSeisena : MaximoPatrulla;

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
