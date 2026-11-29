using System.Net;
using System.Net.Http.Json;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Modulos.Miembros.Apoderados;
using EcosistemaScout.Api.Modulos.Miembros.Beneficiarios;
using EcosistemaScout.Api.Modulos.Miembros.Unidades;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;

namespace EcosistemaScout.Tests;

/// <summary>Permisos por cargo: alcance por unidad del dirigente e incompatibilidad del Art. 87.</summary>
public class AlcanceTests(FabricaApiPruebas fabrica) : IClassFixture<FabricaApiPruebas>
{
    private static int _siguienteRut = 23_000_000;

    private static string NuevoRut()
    {
        var numero = Interlocked.Increment(ref _siguienteRut);
        return $"{numero}-{Rut.CalcularDv(numero)}";
    }

    [Fact]
    public async Task DirigenteDeUnidad_SoloListaYRegistraBeneficiariosDeSuUnidad()
    {
        // En los datos demo, dirigente@demo.cl es Responsable de Unidad de la Tropa Lautaro.
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var dirigente = await fabrica.ClienteComoAsync("dirigente@demo.cl");
        var otra = (await (await admin.PostAsJsonAsync("/api/miembros/unidades",
            new SolicitudUnidad($"Unidad {Guid.NewGuid():N}"[..20], "scouts"))).LeerAsync<UnidadDto>()).Datos!;

        var lista = (await (await dirigente.GetAsync("/api/miembros/beneficiarios?tamano=100"))
            .LeerAsync<Pagina<BeneficiarioResumen>>()).Datos!;
        var enOtraUnidad = await dirigente.PostAsJsonAsync("/api/miembros/beneficiarios",
            new SolicitudBeneficiario(NuevoRut(), "Ana", "Pérez", new DateOnly(2014, 3, 1), null, otra.Id, null, null, null));

        Assert.NotEmpty(lista.Elementos);
        Assert.All(lista.Elementos, b => Assert.Equal("Tropa Lautaro", b.Unidad));
        Assert.Equal(HttpStatusCode.Forbidden, enOtraUnidad.StatusCode);
    }

    [Fact]
    public async Task DirigenteQueEsApoderado_ConCargoEnElComite_AvisaArt87_YGuardaAlConfirmar()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var rut = NuevoRut();
        var unidad = (await (await admin.PostAsJsonAsync("/api/miembros/unidades",
            new SolicitudUnidad($"Unidad {Guid.NewGuid():N}"[..20], "guias"))).LeerAsync<UnidadDto>()).Datos!;
        await admin.PostAsJsonAsync("/api/miembros/apoderados",
            new SolicitudApoderado(rut, "Paula", "Ríos", $"paula{Guid.NewGuid():N}@correo.cl", null));
        var voluntario = (await (await admin.PostAsJsonAsync("/api/miembros/voluntarios",
            new SolicitudVoluntario(rut, "Paula", "Ríos", null, null))).LeerAsync<VoluntarioDetalle>()).Datos!;
        var ruta = $"/api/miembros/voluntarios/{voluntario.Id}/cargos";
        var inicio = DateOnly.FromDateTime(DateTime.Today).AddMonths(-1);

        var dirigente = await admin.PostAsJsonAsync(ruta, new SolicitudCargo(4, unidad.Id, inicio, null));
        var tesoreria = new SolicitudCargo(7, null, inicio, null);
        var sinConfirmar = await admin.PostAsJsonAsync(ruta, tesoreria);
        var confirmado = new HttpRequestMessage(HttpMethod.Post, ruta) { Content = JsonContent.Create(tesoreria) };
        confirmado.Headers.Add(ConfirmacionAvisos.Encabezado, "true");
        var guardado = await admin.SendAsync(confirmado);

        Assert.Equal(HttpStatusCode.OK, dirigente.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, sinConfirmar.StatusCode);
        Assert.Contains((await sinConfirmar.LeerAsync<AvisosPorConfirmar>()).Datos!.Avisos, a => a.Contains("Art. 87"));
        Assert.Equal(HttpStatusCode.OK, guardado.StatusCode);
    }
}
