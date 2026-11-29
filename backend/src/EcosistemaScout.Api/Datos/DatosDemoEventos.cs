using EcosistemaScout.Api.Modulos.Eventos;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Datos;

/// <summary>
/// Calendario ficticio para desarrollo: actividades de grupo y de unidades alrededor de la fecha actual (pasadas,
/// próximas y una salida dentro de los 15 días del Art. 65). Se carga después de Miembros y una sola vez.
/// </summary>
public class DatosDemoEventos(AppDbContext db, ILogger<DatosDemoEventos> log)
{
    // (título, tipo, días desde hoy, hora de inicio, duración en horas, unidades o vacío si es de grupo, responsable, estado, lugar)
    private static readonly (string Titulo, string Tipo, int Dias, int Hora, int Horas, string[] Unidades, string? Responsable, string Estado, string Lugar)[] Eventos =
    [
        ("Día de actividades de grupo", "dia-actividades", 0, 15, 3, [], "veronica.salinas@demo.cl", "confirmado", "Sede del grupo"),
        ("Salida al Cerro San Cristóbal", "salida", 6, 9, 8, ["Tropa Lautaro"], "dirigente@demo.cl", "preparacion", "Parque Metropolitano"),
        ("Promesa de la Manada", "especial", 10, 11, 2, ["Manada Seeonee"], "javiera.poblete@demo.cl", "confirmado", "Sede del grupo"),
        ("Excursión al Cajón del Maipo", "excursion", 20, 8, 34, ["Compañía Copihue", "Tropa Lautaro"], "veronica.salinas@demo.cl", "confirmado", "San José de Maipo"),
        ("Aniversario del grupo", "especial", 30, 17, 4, [], "veronica.salinas@demo.cl", "confirmado", "Parroquia del barrio"),
        ("Campamento de verano", "campamento", 45, 10, 6 * 24, [], "veronica.salinas@demo.cl", "preparacion", "Lago Rapel"),
        ("Vuelo de la Bandada", "dia-actividades", -7, 15, 3, ["Bandada Picaflores"], "nicolas.riquelme@demo.cl", "realizado", "Plaza del barrio"),
        ("Salida de la Avanzada", "salida", -14, 9, 9, ["Avanzada Los Andes"], null, "cancelado", "Reserva Río Clarillo"),
    ];

    public async Task CargarAsync()
    {
        if (await db.Eventos.AnyAsync()) return;

        var unidades = await db.Unidades.ToDictionaryAsync(u => u.Nombre, u => u.Id);
        var voluntarios = await db.Voluntarios.Where(v => v.Email != null).ToDictionaryAsync(v => v.Email!, v => v.Id);
        // El primer evento cae el próximo sábado (o hoy, si es sábado).
        var hoy = DateTime.Today;
        var sabado = hoy.AddDays(((int)DayOfWeek.Saturday - (int)hoy.DayOfWeek + 7) % 7);

        foreach (var (titulo, tipo, dias, hora, horas, nombres, responsable, estado, lugar) in Eventos)
        {
            if (nombres.Any(n => !unidades.ContainsKey(n))) continue;
            var inicio = (dias == 0 ? sabado : hoy.AddDays(dias)).AddHours(hora);
            db.Eventos.Add(new Evento
            {
                Titulo = titulo, Tipo = tipo, Inicio = inicio, Fin = inicio.AddHours(horas), Lugar = lugar,
                DeTodoElGrupo = nombres.Length == 0, Estado = estado,
                ResponsableId = responsable is not null && voluntarios.TryGetValue(responsable, out var id) ? id : null,
                Descripcion = tipo == "campamento" ? "Campamento anual de todo el grupo. Se informará la lista de equipo." : null,
                Unidades = nombres.Select(n => new EventoUnidad { UnidadId = unidades[n] }).ToList(),
            });
        }
        await db.SaveChangesAsync();
        log.LogInformation("Eventos demo cargados: {Eventos}.", Eventos.Length);
    }
}
