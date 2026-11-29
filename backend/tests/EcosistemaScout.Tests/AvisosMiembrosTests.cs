using System.Net;
using System.Net.Http.Json;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Modulos.Base.Inicio;
using EcosistemaScout.Api.Modulos.Miembros.Beneficiarios;
using EcosistemaScout.Api.Modulos.Miembros.Unidades;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;

namespace EcosistemaScout.Tests;

/// <summary>Autorización de imagen y voz, certificados de dirigentes y sus alertas en el inicio.</summary>
public class AvisosMiembrosTests(FabricaApiPruebas fabrica) : IClassFixture<FabricaApiPruebas>
{
    private static int _siguienteRut = 24_000_000;

    private static string NuevoRut()
    {
        var numero = Interlocked.Increment(ref _siguienteRut);
        return $"{numero}-{Rut.CalcularDv(numero)}";
    }

    [Fact]
    public async Task AutorizacionDeImagen_SeRegistra_YAlRevocarlaVuelveAlAviso()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var unidad = (await (await admin.PostAsJsonAsync("/api/miembros/unidades",
            new SolicitudUnidad($"Unidad {Guid.NewGuid():N}"[..20], "lobatos"))).LeerAsync<UnidadDto>()).Datos!;
        var nuevo = (await (await admin.PostAsJsonAsync("/api/miembros/beneficiarios",
            new SolicitudBeneficiario(NuevoRut(), "Clara", "Mena", new DateOnly(2017, 5, 2), null, unidad.Id, null, null, null)))
            .LeerAsync<BeneficiarioDetalle>()).Datos!;
        var ruta = $"/api/miembros/beneficiarios/{nuevo.Id}/autorizacion-imagen";

        var registrada = (await (await admin.PostAsJsonAsync(ruta, new SolicitudAutorizacionImagen(null))).LeerAsync<BeneficiarioDetalle>()).Datos!;
        var revocada = (await (await admin.PostAsync($"{ruta}/revocar", null)).LeerAsync<BeneficiarioDetalle>()).Datos!;
        var pendientes = (await (await admin.GetAsync($"/api/miembros/beneficiarios?unidadId={unidad.Id}&aviso=imagen-pendiente"))
            .LeerAsync<Pagina<BeneficiarioResumen>>()).Datos!;

        Assert.Equal("sin-autorizacion", nuevo.EstadoImagen);
        Assert.Equal("vigente", registrada.EstadoImagen);
        Assert.Equal("revocada", revocada.EstadoImagen);
        Assert.Contains(pendientes.Elementos, b => b.Id == nuevo.Id);
    }

    [Fact]
    public async Task DirigenteSinCertificados_ApareceEnElFiltroYEnLaAlertaDelInicio()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var unidad = (await (await admin.PostAsJsonAsync("/api/miembros/unidades",
            new SolicitudUnidad($"Unidad {Guid.NewGuid():N}"[..20], "scouts"))).LeerAsync<UnidadDto>()).Datos!;
        var voluntario = (await (await admin.PostAsJsonAsync("/api/miembros/voluntarios",
            new SolicitudVoluntario(NuevoRut(), "Iván", "Soto", null, null, "activo"))).LeerAsync<VoluntarioDetalle>()).Datos!;
        await admin.PostAsJsonAsync($"/api/miembros/voluntarios/{voluntario.Id}/cargos",
            new SolicitudCargo(5, unidad.Id, DateOnly.FromDateTime(DateTime.Today).AddMonths(-1), null));

        var pendientes = (await (await admin.GetAsync("/api/miembros/voluntarios?certificadosPendientes=true&tamano=100"))
            .LeerAsync<Pagina<VoluntarioResumen>>()).Datos!;
        var resumen = (await (await admin.GetAsync("/api/base/inicio")).LeerAsync<ResumenInicio>()).Datos!;
        var categoriaInvalida = await admin.PutAsJsonAsync($"/api/miembros/voluntarios/{voluntario.Id}",
            new SolicitudVoluntario(voluntario.Rut, "Iván", "Soto", null, null, "vip"));

        var encontrado = Assert.Single(pendientes.Elementos, v => v.Id == voluntario.Id);
        Assert.Equal("sin-registrar", encontrado.EstadoCertificados);
        Assert.True(encontrado.RequiereCertificados);
        Assert.True(resumen.Miembros!.CertificadosPendientes >= 1);
        Assert.Equal(HttpStatusCode.BadRequest, categoriaInvalida.StatusCode);
    }
}
