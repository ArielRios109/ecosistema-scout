using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using EcosistemaScout.Api.Modulos.Miembros;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Inventario;

public record ReservaDto(
    long Id, long BienId, string CodigoBien, string Bien, int Cantidad, string Actividad, DateOnly FechaDesde,
    DateOnly FechaHasta, string Estado, string? ReservadoPor);

public record SolicitudReserva(
    [Range(1, 100_000, ErrorMessage = "La cantidad debe ser al menos 1.")] int Cantidad,
    [Required(ErrorMessage = "Indica la actividad.")][MaxLength(120, ErrorMessage = "La actividad admite hasta 120 caracteres.")] string Actividad,
    DateOnly FechaDesde,
    DateOnly FechaHasta);

/// <summary>
/// Reservas de material para una salida o evento (PGS, Inventario). Apartan unidades en un rango de fechas: mientras
/// estén activas, descuentan lo disponible para otros préstamos y reservas que se crucen con esas fechas.
/// </summary>
[ApiController]
[Route("api/inventario")]
[Authorize(Policy = Politicas.Inventario)]
public class ReservasController(AppDbContext db, IUsuarioActual usuarioActual, ServicioAlcance alcance) : ControllerBase
{
    /// <summary>Reservas activas que aún no terminan, de la más próxima a la más lejana.</summary>
    [HttpGet("reservas")]
    public async Task<ResponseData<IReadOnlyList<ReservaDto>>> Listar(CancellationToken ct)
    {
        var hoy = Hoy();
        var a = await alcance.ObtenerAsync(ct);
        var consulta = db.ReservasBien.AsNoTracking()
            .Where(r => r.Estado == EstadosReserva.Activa && r.FechaHasta >= hoy);
        if (!a.TodoElGrupo) consulta = consulta.Where(r => r.Bien.UnidadId == null || a.Unidades.Contains(r.Bien.UnidadId.Value));
        return ResponseData.Ok<IReadOnlyList<ReservaDto>>(await Proyectar(consulta.OrderBy(r => r.FechaDesde)).ToListAsync(ct));
    }

    [HttpPost("bienes/{bienId:long}/reservas")]
    [Authorize(Policy = Politicas.InventarioEscritura)]
    public async Task<IActionResult> Reservar(long bienId, SolicitudReserva solicitud, CancellationToken ct)
    {
        var bien = await db.Bienes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == bienId, ct);
        if (bien is null) return NotFound(ResponseData.Error("No se encontró el bien."));
        if (bien.DadoDeBaja) return Conflict(ResponseData.Error("El bien está dado de baja."));
        if (solicitud.FechaDesde < Hoy()) return BadRequest(ResponseData.Error("La reserva no puede empezar en el pasado."));
        if (solicitud.FechaHasta < solicitud.FechaDesde)
        {
            return BadRequest(ResponseData.Error("La fecha de término no puede ser anterior al inicio."));
        }

        var libre = await Disponibilidad.EnRangoAsync(db, bien, solicitud.FechaDesde, solicitud.FechaHasta, null, ct);
        if (solicitud.Cantidad > libre)
        {
            return Conflict(ResponseData.Error(libre <= 0
                ? "No quedan unidades libres en esas fechas: están prestadas o reservadas."
                : $"En esas fechas solo quedan {libre} unidad{(libre == 1 ? "" : "es")} libre{(libre == 1 ? "" : "s")}."));
        }

        var reserva = new ReservaBien
        {
            BienId = bienId,
            Cantidad = solicitud.Cantidad,
            Actividad = solicitud.Actividad.Trim(),
            FechaDesde = solicitud.FechaDesde,
            FechaHasta = solicitud.FechaHasta,
            Estado = EstadosReserva.Activa,
            ReservadoPor = usuarioActual.Id!.Value,
            CreatedAt = DateTime.UtcNow,
        };
        db.ReservasBien.Add(reserva);
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(await Proyectar(db.ReservasBien.Where(r => r.Id == reserva.Id)).FirstAsync(ct), "Material reservado."));
    }

    [HttpPost("reservas/{id:long}/cancelar")]
    [Authorize(Policy = Politicas.InventarioEscritura)]
    public async Task<IActionResult> Cancelar(long id, CancellationToken ct)
    {
        var reserva = await db.ReservasBien.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (reserva is null) return NotFound(ResponseData.Error("No se encontró la reserva."));
        if (reserva.Estado != EstadosReserva.Activa) return Conflict(ResponseData.Error("La reserva ya no está activa."));

        reserva.Estado = EstadosReserva.Cancelada;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(id, "Reserva cancelada."));
    }

    private IQueryable<ReservaDto> Proyectar(IQueryable<ReservaBien> consulta) => consulta.Select(r => new ReservaDto(
        r.Id, r.BienId, r.Bien.Codigo, r.Bien.Nombre, r.Cantidad, r.Actividad, r.FechaDesde, r.FechaHasta, r.Estado,
        db.Users.Where(u => u.Id == r.ReservadoPor).Select(u => u.Nombre).FirstOrDefault()));

    private static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Now);
}

/// <summary>Cuántas unidades de un bien quedan libres en un rango de fechas (sin préstamos activos ni reservas que se crucen).</summary>
public static class Disponibilidad
{
    /// <param name="excluirReserva">Reserva que no se cuenta (la que se está convirtiendo en préstamo).</param>
    public static async Task<int> EnRangoAsync(
        AppDbContext db, Bien bien, DateOnly desde, DateOnly hasta, long? excluirReserva, CancellationToken ct)
    {
        // Un préstamo sin devolver ocupa sus unidades hasta que vuelva, aunque esté vencido.
        var prestadas = await db.Prestamos
            .Where(p => p.BienId == bien.Id && p.FechaDevolucion == null).SumAsync(p => p.Cantidad, ct);
        var reservadas = await db.ReservasBien
            .Where(r => r.BienId == bien.Id && r.Estado == EstadosReserva.Activa && r.Id != excluirReserva
                && r.FechaDesde <= hasta && r.FechaHasta >= desde)
            .SumAsync(r => r.Cantidad, ct);
        return bien.Cantidad - prestadas - reservadas;
    }
}
