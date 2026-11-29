using EcosistemaScout.Api.Datos;

namespace EcosistemaScout.Api.Modulos.Inventario;

/// <summary>Categorías de bienes (carpas, cocina, herramientas, etc.).</summary>
public class CategoriaBien
{
    public long Id { get; set; }
    public string Nombre { get; set; } = null!;

    public ICollection<Bien> Bienes { get; set; } = new List<Bien>();
}

/// <summary>Bienes del grupo con los campos del formulario DAF-FOR-04.</summary>
public class Bien : IConFechas
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public long CategoriaId { get; set; }
    public int Cantidad { get; set; } = 1;
    public string? Marca { get; set; }
    public string? NumeroSerie { get; set; }
    public string? Descripcion { get; set; }
    public DateOnly? FechaAdquisicion { get; set; }
    public int? PrecioCompra { get; set; }
    public int? ValorEstimado { get; set; }
    /// <summary>propio, prestamo, consignacion, comodato o donacion.</summary>
    public string Origen { get; set; } = null!;
    /// <summary>bueno, regular, malo o reparacion.</summary>
    public string Estado { get; set; } = null!;
    public string? Ubicacion { get; set; }
    public long? ResponsableId { get; set; }
    /// <summary>Unidad dueña del bien; null si es del grupo (PGS: hay material de grupo y de cada unidad).</summary>
    public long? UnidadId { get; set; }
    /// <summary>equipo, util, consumible, contenedor o perecible (PGS: cada tipo se controla distinto).</summary>
    public string TipoRecurso { get; set; } = "equipo";
    /// <summary>Solo perecibles: fecha de vencimiento del lote.</summary>
    public DateOnly? FechaVencimiento { get; set; }
    /// <summary>Solo consumibles: bajo esta cantidad hay que reponer.</summary>
    public int? StockMinimo { get; set; }
    public string? FotoPath { get; set; }
    public bool DadoDeBaja { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public CategoriaBien Categoria { get; set; } = null!;
    public ICollection<Prestamo> Prestamos { get; set; } = new List<Prestamo>();
    public BajaBien? Baja { get; set; }
}

/// <summary>Material apartado para una salida o evento en un rango de fechas.</summary>
public class ReservaBien
{
    public long Id { get; set; }
    public long BienId { get; set; }
    public int Cantidad { get; set; }
    public string Actividad { get; set; } = null!;
    public DateOnly FechaDesde { get; set; }
    public DateOnly FechaHasta { get; set; }
    /// <summary>activa, cancelada o usada (cuando se convirtió en préstamo).</summary>
    public string Estado { get; set; } = "activa";
    public long ReservadoPor { get; set; }
    public DateTime CreatedAt { get; set; }

    public Bien Bien { get; set; } = null!;
}

public static class EstadosReserva
{
    public const string Activa = "activa";
    public const string Cancelada = "cancelada";
    public const string Usada = "usada";
}

/// <summary>Salidas de bienes a personas o actividades, con devolución.</summary>
public class Prestamo : IConFechas
{
    public long Id { get; set; }
    public long BienId { get; set; }
    public int Cantidad { get; set; }
    public string Destinatario { get; set; } = null!;
    public string? Actividad { get; set; }
    public DateOnly FechaSalida { get; set; }
    public DateOnly FechaDevolucionEsperada { get; set; }
    public DateOnly? FechaDevolucion { get; set; }
    public string? EstadoDevolucion { get; set; }
    public long RegistradoPor { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Bien Bien { get; set; } = null!;
}

/// <summary>Bajas de inventario (DAF-FOR-09); el bien no se borra.</summary>
public class BajaBien
{
    public long Id { get; set; }
    public long BienId { get; set; }
    /// <summary>venta, robo, donacion, deterioro, perdida u otro.</summary>
    public string Motivo { get; set; } = null!;
    public DateOnly Fecha { get; set; }
    public string? Detalle { get; set; }
    public long RegistradoPor { get; set; }

    public Bien Bien { get; set; } = null!;
}
