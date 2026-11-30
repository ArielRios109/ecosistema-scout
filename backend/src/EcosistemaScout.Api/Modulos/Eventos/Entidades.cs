using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base;
using EcosistemaScout.Api.Modulos.Miembros;

namespace EcosistemaScout.Api.Modulos.Eventos;

/// <summary>
/// Actividad del grupo o de una o más unidades. Las fechas se guardan en hora local (la del grupo), sin zona horaria,
/// porque así se planifican: "sábado a las 9:00".
/// </summary>
public class Evento : IConFechas
{
    public long Id { get; set; }
    public string Titulo { get; set; } = null!;
    /// <summary>dia-actividades, salida, excursion, campamento o especial.</summary>
    public string Tipo { get; set; } = null!;
    public DateTime Inicio { get; set; }
    public DateTime Fin { get; set; }
    public string? Lugar { get; set; }
    /// <summary>Es de todo el grupo; si no, de las unidades indicadas.</summary>
    public bool DeTodoElGrupo { get; set; }
    public long? ResponsableId { get; set; }
    /// <summary>preparacion, confirmado, realizado o cancelado.</summary>
    public string Estado { get; set; } = EstadosEvento.Preparacion;
    public string? Descripcion { get; set; }
    public long? CreadoPorId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Voluntario? Responsable { get; set; }
    public Usuario? CreadoPor { get; set; }
    public ICollection<EventoUnidad> Unidades { get; set; } = new List<EventoUnidad>();
}

/// <summary>Unidades que participan de un evento que no es de todo el grupo.</summary>
public class EventoUnidad
{
    public long EventoId { get; set; }
    public long UnidadId { get; set; }

    public Evento Evento { get; set; } = null!;
    public Unidad Unidad { get; set; } = null!;
}

public static class TiposEvento
{
    public const string Salida = "salida";
    public const string Excursion = "excursion";
    public const string Campamento = "campamento";

    public static readonly IReadOnlyList<string> Todos = ["dia-actividades", Salida, Excursion, Campamento, "especial"];
}

public static class EstadosEvento
{
    public const string Preparacion = "preparacion";
    public const string Confirmado = "confirmado";
    public const string Realizado = "realizado";
    public const string Cancelado = "cancelado";

    public static readonly IReadOnlyList<string> Todos = [Preparacion, Confirmado, Realizado, Cancelado];
}
