using EcosistemaScout.Api.Datos;
using Microsoft.EntityFrameworkCore;
using static EcosistemaScout.Api.Datos.ConfiguracionComun;

namespace EcosistemaScout.Api.Modulos.Eventos;

/// <summary>Mapeo de las tablas del módulo Eventos.</summary>
internal static class ModeloEventos
{
    public static void Configurar(ModelBuilder builder)
    {
        builder.Entity<Evento>(e =>
        {
            e.ToTable("eventos", t =>
            {
                t.HasCheckConstraint("ck_eventos_tipo", EnLista("tipo", [.. TiposEvento.Todos]));
                t.HasCheckConstraint("ck_eventos_estado", EnLista("estado", [.. EstadosEvento.Todos]));
                t.HasCheckConstraint("ck_eventos_fechas", "fin >= inicio");
            });
            e.Property(x => x.Titulo).HasMaxLength(120);
            e.Property(x => x.Tipo).HasMaxLength(20);
            e.Property(x => x.Estado).HasMaxLength(15);
            e.Property(x => x.Lugar).HasMaxLength(160);
            e.Property(x => x.Descripcion).HasMaxLength(2000);
            e.Property(x => x.Inicio).HasColumnType("timestamp without time zone");
            e.Property(x => x.Fin).HasColumnType("timestamp without time zone");
            e.HasIndex(x => new { x.Inicio, x.Fin });
            e.HasOne(x => x.Responsable).WithMany().HasForeignKey(x => x.ResponsableId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.CreadoPor).WithMany().HasForeignKey(x => x.CreadoPorId).OnDelete(DeleteBehavior.SetNull);
            e.ConFechas();
        });

        builder.Entity<EventoUnidad>(e =>
        {
            e.ToTable("evento_unidad");
            e.HasKey(x => new { x.EventoId, x.UnidadId });
            e.HasOne(x => x.Evento).WithMany(x => x.Unidades).HasForeignKey(x => x.EventoId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Unidad).WithMany().HasForeignKey(x => x.UnidadId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
