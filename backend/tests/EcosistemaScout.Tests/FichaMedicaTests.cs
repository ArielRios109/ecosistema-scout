using System.Net;
using System.Net.Http.Json;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Miembros.Beneficiarios;
using EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;
using EcosistemaScout.Api.Modulos.Miembros.Unidades;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EcosistemaScout.Tests;

public class FichaMedicaTests(FabricaApiPruebas fabrica) : IClassFixture<FabricaApiPruebas>
{
    private static int _siguienteRut = 19_000_000;

    private static readonly SolicitudFichaMedica Ficha = new(
        "Fonasa", "o+", "Penicilina", "Asma leve", "Inhalador salbutamol", "Celíaco", "Se angustia de noche lejos de casa");

    /// <summary>Beneficiario nuevo en la unidad indicada o, si no se indica, en una unidad nueva (sin dirigentes).</summary>
    private async Task<(long Id, string Ruta)> NuevoBeneficiarioAsync(long? unidadId = null)
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        unidadId ??= (await (await admin.PostAsJsonAsync("/api/miembros/unidades",
            new SolicitudUnidad($"Unidad {Guid.NewGuid():N}"[..20], "pioneros"))).LeerAsync<UnidadDto>()).Datos!.Id;
        var numero = Interlocked.Increment(ref _siguienteRut);
        var beneficiario = (await (await admin.PostAsJsonAsync("/api/miembros/beneficiarios",
            new SolicitudBeneficiario($"{numero}-{Rut.CalcularDv(numero)}", "Benjamín", "Rojas", new DateOnly(2014, 1, 15),
                null, unidadId.Value, null, null, null))).LeerAsync<BeneficiarioDetalle>()).Datos!;
        return (beneficiario.Id, $"/api/miembros/beneficiarios/{beneficiario.Id}/ficha-medica");
    }

    private async Task<long> UnidadIdAsync(string nombre)
    {
        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Unidades.Where(u => u.Nombre == nombre).Select(u => u.Id).SingleAsync();
    }

    [Fact]
    public async Task SinFicha_DevuelveExisteFalse()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var (_, ruta) = await NuevoBeneficiarioAsync();

        var ficha = (await (await admin.GetAsync(ruta)).LeerAsync<FichaMedicaDto>()).Datos!;

        Assert.False(ficha.Existe);
    }

    [Fact]
    public async Task DirigenteDeLaUnidad_GuardaYLeeLaFicha_ConAutorYFecha()
    {
        // En los datos demo, dirigente@demo.cl es Responsable de Unidad de la Tropa Lautaro.
        var dirigente = await fabrica.ClienteComoAsync("dirigente@demo.cl");
        var (_, ruta) = await NuevoBeneficiarioAsync(await UnidadIdAsync("Tropa Lautaro"));

        var put = await dirigente.PutAsJsonAsync(ruta, Ficha);
        Assert.True(put.IsSuccessStatusCode, await put.Content.ReadAsStringAsync());
        var ficha = (await (await dirigente.GetAsync(ruta)).LeerAsync<FichaMedicaDto>()).Datos!;

        Assert.True(ficha.Existe);
        Assert.Equal("Penicilina", ficha.Alergias);
        Assert.Equal("O+", ficha.GrupoSanguineo);
        Assert.NotNull(ficha.ActualizadaPor);
        Assert.NotNull(ficha.ActualizadaEl);
    }

    [Fact]
    public async Task LaFicha_SeGuardaCifrada_YLaBitacoraNoMuestraLosDatos()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var (id, ruta) = await NuevoBeneficiarioAsync();

        await admin.PutAsJsonAsync(ruta, Ficha);

        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var guardada = await db.FichasMedicas.AsNoTracking().SingleAsync(f => f.BeneficiarioId == id);
        Assert.NotNull(guardada.Alergias);
        Assert.DoesNotContain("Penicilina", guardada.Alergias);
        Assert.DoesNotContain("Asma", guardada.Enfermedades);

        var registro = await db.Bitacora.AsNoTracking()
            .Where(b => b.Entidad == "fichas_medicas" && b.EntidadId == guardada.Id).SingleAsync();
        Assert.DoesNotContain("Penicilina", registro.Despues);
        Assert.Contains("(dato protegido)", registro.Despues);
    }

    [Fact]
    public async Task GrupoSanguineoInvalido_Devuelve400()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var (_, ruta) = await NuevoBeneficiarioAsync();

        var respuesta = await admin.PutAsJsonAsync(ruta, Ficha with { GrupoSanguineo = "Z9" });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    [Theory]
    [InlineData("tesoreria@demo.cl")]
    [InlineData("apoderado@demo.cl")]
    [InlineData("revisor@demo.cl")]
    public async Task SinCargoEnLaUnidadNiSerApoderado_NoAccedenALaFicha(string usuario)
    {
        var cliente = await fabrica.ClienteComoAsync(usuario);
        var (_, ruta) = await NuevoBeneficiarioAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync(ruta)).StatusCode);
    }

    [Fact]
    public async Task DirigenteDeOtraUnidad_NiSiquieraVeAlBeneficiario()
    {
        var dirigente = await fabrica.ClienteComoAsync("dirigente@demo.cl");
        var (id, ruta) = await NuevoBeneficiarioAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await dirigente.GetAsync(ruta)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await dirigente.GetAsync($"/api/miembros/beneficiarios/{id}")).StatusCode);
    }

    [Fact]
    public async Task Apoderado_LlenaLaFichaDeSuHijo_ConConsentimiento_YQuedaPendienteDeRevision()
    {
        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hijoId = await db.BeneficiarioApoderado
            .Where(v => v.Apoderado.Email == "apoderado@demo.cl").Select(v => v.BeneficiarioId).FirstAsync();
        var ruta = $"/api/miembros/beneficiarios/{hijoId}/ficha-medica";
        var apoderado = await fabrica.ClienteComoAsync("apoderado@demo.cl");
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var completa = new FichaAgsch
        {
            Prevision = "isapre", PrevisionDetalle = "Colmena", GrupoSanguineo = "a+", TieneAlergias = "si", Alergias = "Penicilina",
            Enfermedades = ["asma", "otra"], EnfermedadOtra = "Rinitis", DiagnosticoCaracteristicas = "no", AplicaGineco = "n/a",
        };

        var sinConsentimiento = await apoderado.PutAsJsonAsync(ruta, Ficha with { Formulario = completa });
        var conConsentimiento = (await (await apoderado.PutAsJsonAsync(ruta, Ficha with { Formulario = completa, Consentimiento = true }))
            .LeerAsync<FichaMedicaDto>()).Datos!;
        var revisada = (await (await admin.PostAsync($"{ruta}/revisar", null)).LeerAsync<FichaMedicaDto>()).Datos!;
        var noRevisa = await apoderado.PostAsync($"{ruta}/revisar", null);

        Assert.Equal(HttpStatusCode.BadRequest, sinConsentimiento.StatusCode);
        Assert.NotNull(conConsentimiento.ConsentimientoEl);
        Assert.Null(conConsentimiento.RevisadaEl);
        Assert.Equal("A+", conConsentimiento.Formulario!.GrupoSanguineo);
        Assert.Equal("Asma, Rinitis", conConsentimiento.Enfermedades);
        Assert.Equal("Isapre Colmena", conConsentimiento.Prevision);
        Assert.NotNull(revisada.RevisadaEl);
        Assert.Equal(HttpStatusCode.Forbidden, noRevisa.StatusCode);
        var fichaId = await db.FichasMedicas.Where(f => f.BeneficiarioId == hijoId).Select(f => f.Id).SingleAsync();
        await apoderado.GetAsync(ruta);
        Assert.True(await db.Bitacora.AnyAsync(b => b.Accion == "leer" && b.Entidad == "fichas_medicas" && b.EntidadId == fichaId));
    }

    [Fact]
    public async Task FichaCompleta_ConRespuestaInvalida_Devuelve400()
    {
        var admin = await fabrica.ClienteComoAsync("admin@demo.cl");
        var (_, ruta) = await NuevoBeneficiarioAsync();

        var respuesta = await admin.PutAsJsonAsync(ruta, Ficha with { Formulario = new FichaAgsch { TieneAlergias = "quizas" } });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }
}
