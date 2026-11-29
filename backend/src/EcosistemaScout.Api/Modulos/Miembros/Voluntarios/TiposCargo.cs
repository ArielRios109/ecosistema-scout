namespace EcosistemaScout.Api.Modulos.Miembros.Voluntarios;

/// <summary>
/// Cargo del catálogo de la AGSCH (PGS, sección "Cargos"). El alcance dice si el cargo es de una unidad
/// ("unidad", exige unidad), de todo el grupo ("grupo", sin unidad) o si la unidad es opcional ("libre").
/// </summary>
public class TipoCargo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public string Alcance { get; set; } = null!;
    /// <summary>Dirigente o guiadora (Art. 87: no puede tener cargo en el Comité si además es apoderado).</summary>
    public bool EsDirigente { get; set; }
    /// <summary>Cargo de la Directiva del Comité de Grupo.</summary>
    public bool EsComite { get; set; }
    /// <summary>Ve y gestiona los datos de todo el grupo (si no, solo los de su unidad).</summary>
    public bool VeTodoElGrupo { get; set; }
    public short Orden { get; set; }
}

/// <summary>Catálogo base de cargos según el PGS. Los Id son fijos porque la migración los usa para traducir los cargos antiguos.</summary>
public static class TiposCargo
{
    public const string AlcanceGrupo = "grupo";
    public const string AlcanceUnidad = "unidad";
    public const string AlcanceLibre = "libre";

    public const long ResponsableGrupo = 1;
    public const long AsistenteGrupo = 2;
    public const long SecretariaConsejo = 3;
    public const long Colaborador = 13;

    public static readonly IReadOnlyList<TipoCargo> Catalogo =
    [
        new() { Id = 1, Codigo = "responsable-grupo", Nombre = "Responsable de Grupo", Alcance = AlcanceGrupo, EsDirigente = true, VeTodoElGrupo = true, Orden = 1 },
        new() { Id = 2, Codigo = "asistente-grupo", Nombre = "Asistente de Grupo", Alcance = AlcanceGrupo, EsDirigente = true, VeTodoElGrupo = true, Orden = 2 },
        new() { Id = 3, Codigo = "secretaria-consejo", Nombre = "Secretaría del Consejo", Alcance = AlcanceGrupo, VeTodoElGrupo = true, Orden = 3 },
        new() { Id = 4, Codigo = "responsable-unidad", Nombre = "Responsable de Unidad", Alcance = AlcanceUnidad, EsDirigente = true, Orden = 4 },
        new() { Id = 5, Codigo = "asistente-unidad", Nombre = "Asistente de Unidad", Alcance = AlcanceUnidad, EsDirigente = true, Orden = 5 },
        new() { Id = 6, Codigo = "presidencia-comite", Nombre = "Presidencia del Comité", Alcance = AlcanceGrupo, EsComite = true, Orden = 6 },
        new() { Id = 7, Codigo = "tesoreria-comite", Nombre = "Tesorería del Comité", Alcance = AlcanceGrupo, EsComite = true, Orden = 7 },
        new() { Id = 8, Codigo = "secretaria-comite", Nombre = "Secretaría del Comité", Alcance = AlcanceGrupo, EsComite = true, Orden = 8 },
        new() { Id = 9, Codigo = "representante-rama", Nombre = "Representante de rama", Alcance = AlcanceUnidad, EsComite = true, Orden = 9 },
        new() { Id = 10, Codigo = "representante-patrocinante", Nombre = "Representante de la Institución Patrocinante", Alcance = AlcanceGrupo, Orden = 10 },
        new() { Id = 11, Codigo = "asesor-religioso", Nombre = "Asesora o asesor religioso", Alcance = AlcanceGrupo, Orden = 11 },
        new() { Id = 12, Codigo = "comision-revisora", Nombre = "Comisión Revisora de Cuentas", Alcance = AlcanceGrupo, Orden = 12 },
        new() { Id = 13, Codigo = "colaborador", Nombre = "Colaborador o apoyo", Alcance = AlcanceLibre, Orden = 13 },
    ];

    /// <summary>
    /// Traduce un cargo escrito a mano (como se guardaban antes) al catálogo. Lo que no se reconoce queda como
    /// colaborador; la migración conserva el texto original en el detalle del cargo.
    /// </summary>
    public static long IdPorNombre(string nombre) => Normalizar(nombre) switch
    {
        "responsable de grupo" or "jefe de grupo" or "jefa de grupo" => 1,
        "asistente de grupo" => 2,
        "secretaria del consejo" or "secretario del consejo" => 3,
        "responsable de unidad" or "jefe de unidad" or "jefa de unidad" => 4,
        "asistente de unidad" => 5,
        "presidencia del comite" or "presidente del comite" or "presidenta del comite" => 6,
        "tesoreria" or "tesoreria del comite" or "tesorero" or "tesorera" => 7,
        "secretaria del comite" => 8,
        "representante de rama" => 9,
        "comision revisora" or "comision revisora de cuentas" => 12,
        _ => Colaborador,
    };

    private static string Normalizar(string texto) => texto.Trim().ToLowerInvariant()
        .Replace('á', 'a').Replace('é', 'e').Replace('í', 'i').Replace('ó', 'o').Replace('ú', 'u');
}
