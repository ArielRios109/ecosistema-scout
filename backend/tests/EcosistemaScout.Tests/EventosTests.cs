using System.Net;
using System.Net.Http.Json;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Eventos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EcosistemaScout.Tests;

public class EventosTests(FabricaApiPruebas fabrica) : IClassFixture<FabricaApiPruebas>
{
    /// <summary>Fechas lejanas para no cruzarse con el calendario demo.</summary>
    private static readonly DateTime Base = new(2031, 3, 10, 9, 0, 0);

    private static SolicitudEvento Evento(string titulo, DateTime inicio, int horas, bool deGrupo, params long[] unidades) =>
        new(titulo, "dia-actividades", inicio, inicio.AddHours(horas), "Sede", deGrupo, unidades, null, "confirmado", null);

    private async Task<long> UnidadIdAsync(string nombre)
    {
        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Unidades.Where(u => u.Nombre == nombre).Select(u => u.Id).SingleAsync();
    }

    private async Task<long> UnidadDeHijoDelApoderadoAsync()
    {
        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.BeneficiarioApoderado.Where(v => v.Apoderado.Email == "apoderado@demo.cl")
            .Select(v => v.Beneficiario.UnidadId).FirstAsync();
    }

    private static async Task<IReadOnlyList<EventoDto>> ListarAsync(HttpClient cliente, DateTime desde, DateTime hasta) =>
        (await (await cliente.GetAsync($"/api/eventos?desde={desde:yyyy-MM-dd}&hasta={hasta:yyyy-MM-dd}"))
            .LeerAsync<IReadOnlyList<EventoDto>>()).Datos!;

    [Fact]
    public async Task ResponsableDeUnidad_CreaEnSuUnidad_PeroNoEnOtraNiDeGrupo()
    {
        var dirigente = await fabrica.ClienteComoAsync("dirigente@demo.cl");
        var tropa = await UnidadIdAsync("Tropa Lautaro");
        var manada = await UnidadIdAsync("Manada Seeonee");

        var propio = await dirigente.PostAsJsonAsync("/api/eventos", Evento("Reunión de patrulla", Base, 2, false, tropa));
        var otra = await dirigente.PostAsJsonAsync("/api/eventos", Evento("Ajeno", Base, 2, false, manada));
        var compartido = await dirigente.PostAsJsonAsync("/api/eventos", Evento("Compartido", Base, 2, false, tropa, manada));
        var deGrupo = await dirigente.PostAsJsonAsync("/api/eventos", Evento("De grupo", Base, 2, true));

        Assert.Equal(HttpStatusCode.Created, propio.StatusCode);
        Assert.True((await propio.LeerAsync<EventoDto>()).Datos!.PuedeEditar);
        Assert.Equal(HttpStatusCode.Forbidden, otra.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, compartido.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, deGrupo.StatusCode);
    }

    [Fact]
    public async Task CadaRol_VeSoloLosEventosDeSuAlcance_YTesoreriaYApoderadoNoCrean()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var dia = Base.AddDays(30);
        var unidadHijo = await UnidadDeHijoDelApoderadoAsync();
        var otraUnidad = await UnidadIdAsync(unidadHijo == await UnidadIdAsync("Clan Rucamanque") ? "Manada Seeonee" : "Clan Rucamanque");
        await admin.PostAsJsonAsync("/api/eventos", Evento("Grupo", dia, 2, true));
        await admin.PostAsJsonAsync("/api/eventos", Evento("Del hijo", dia, 2, false, unidadHijo));
        await admin.PostAsJsonAsync("/api/eventos", Evento("De otra unidad", dia, 2, false, otraUnidad));
        await admin.PostAsJsonAsync("/api/eventos", Evento("Borrador", dia, 2, true) with { Estado = "preparacion" });
        var apoderado = await fabrica.ClienteComoAsync("apoderado@demo.cl");
        var tesoreria = await fabrica.ClienteComoAsync("tesoreria@demo.cl");

        var vistosApoderado = (await ListarAsync(apoderado, dia, dia)).Select(e => e.Titulo).ToList();
        var vistosTesoreria = await ListarAsync(tesoreria, dia, dia);
        var creaApoderado = await apoderado.PostAsJsonAsync("/api/eventos", Evento("No", dia, 1, false, unidadHijo));
        var creaTesoreria = await tesoreria.PostAsJsonAsync("/api/eventos", Evento("No", dia, 1, true));

        Assert.Equal(["Grupo", "Del hijo"], vistosApoderado);
        Assert.Equal(4, vistosTesoreria.Count);
        Assert.All(vistosTesoreria, e => Assert.False(e.PuedeEditar));
        Assert.Equal(HttpStatusCode.Forbidden, creaApoderado.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, creaTesoreria.StatusCode);
    }

    [Fact]
    public async Task RangoDeFechas_IncluyeLosEventosDeVariosDiasQueSeCruzan_YValidaElRango()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var inicio = Base.AddDays(60);
        await admin.PostAsJsonAsync("/api/eventos", Evento("Campamento largo", inicio, 5 * 24, true) with { Tipo = "campamento" });
        await admin.PostAsJsonAsync("/api/eventos", Evento("Después", inicio.AddDays(10), 2, true));

        var semanaDelMedio = await ListarAsync(admin, inicio.AddDays(2), inicio.AddDays(3));
        var antes = await ListarAsync(admin, inicio.AddDays(-5), inicio.AddDays(-1));
        var invertido = await admin.GetAsync($"/api/eventos?desde={inicio:yyyy-MM-dd}&hasta={inicio.AddDays(-1):yyyy-MM-dd}");

        Assert.Equal(["Campamento largo"], semanaDelMedio.Select(e => e.Titulo));
        Assert.Empty(antes);
        Assert.Equal(HttpStatusCode.BadRequest, invertido.StatusCode);
    }

    [Fact]
    public async Task SalidaConMenosDe15Dias_RecuerdaInformarAlDistrito()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var pronto = DateTime.Today.AddDays(5).AddHours(9);

        var salida = await (await admin.PostAsJsonAsync("/api/eventos",
            Evento("Salida pronta", pronto, 6, true) with { Tipo = "salida" })).LeerAsync<EventoDto>();
        var lejana = await (await admin.PostAsJsonAsync("/api/eventos",
            Evento("Salida lejana", pronto.AddDays(30), 6, true) with { Tipo = "salida" })).LeerAsync<EventoDto>();

        Assert.Equal(EventosController.TextoAvisoDistrito, salida.Datos!.Aviso);
        Assert.Contains("Art. 65", salida.Mensaje);
        Assert.Null(lejana.Datos!.Aviso);
    }
}
