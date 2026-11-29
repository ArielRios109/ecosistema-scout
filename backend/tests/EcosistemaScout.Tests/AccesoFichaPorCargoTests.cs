using System.Net;
using System.Net.Http.Json;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Miembros;
using EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EcosistemaScout.Tests;

/// <summary>
/// Acceso a la ficha según el PGS. Cada prueba usa su propia API (base en memoria aparte) porque cambia los cargos
/// de una cuenta demo y eso no debe afectar a las demás pruebas.
/// </summary>
public class AccesoFichaPorCargoTests
{
    /// <summary>Da a la cuenta un cargo vigente y devuelve la ruta de una ficha de otra unidad (la Tropa no es).</summary>
    private static async Task<string> PrepararAsync(FabricaApiPruebas fabrica, string email, long tipoCargo)
    {
        using var scope = fabrica.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var usuario = await db.Users.SingleAsync(u => u.Email == email);
        db.Voluntarios.Add(new Voluntario
        {
            Rut = $"{30_000_000 + tipoCargo}-{Rut.CalcularDv(30_000_000 + (int)tipoCargo)}", Nombres = "Prueba", Apellidos = "Cargo",
            UsuarioId = usuario.Id,
            Cargos = [new CargoVoluntario { TipoCargoId = tipoCargo, FechaInicio = DateOnly.FromDateTime(DateTime.Today).AddMonths(-1) }],
        });
        await db.SaveChangesAsync();
        var beneficiario = await db.Beneficiarios.Where(b => b.Unidad.Nombre != "Tropa Lautaro" && b.FichaMedica != null)
            .Select(b => b.Id).FirstAsync();
        return $"/api/miembros/beneficiarios/{beneficiario}/ficha-medica";
    }

    [Fact]
    public async Task AsistenteDeGrupo_VeLasFichasDeTodoElGrupo()
    {
        await using var fabrica = new FabricaApiPruebas();
        var ruta = await PrepararAsync(fabrica, "dirigente@demo.cl", TiposCargo.AsistenteGrupo);
        var asistente = await fabrica.ClienteComoAsync("dirigente@demo.cl");

        var ficha = await asistente.GetAsync(ruta);

        Assert.Equal(HttpStatusCode.OK, ficha.StatusCode);
    }

    [Fact]
    public async Task SecretariaDelConsejo_AunSiendoAdministracion_NoVeLaFicha()
    {
        await using var fabrica = new FabricaApiPruebas();
        var ruta = await PrepararAsync(fabrica, "admin@demo.cl", TiposCargo.SecretariaConsejo);
        var secretaria = await fabrica.ClienteComoAsync("admin@demo.cl");

        var ficha = await secretaria.GetAsync(ruta);
        var beneficiario = await secretaria.GetAsync(ruta.Replace("/ficha-medica", ""));

        Assert.Equal(HttpStatusCode.Forbidden, ficha.StatusCode);
        Assert.Equal(HttpStatusCode.OK, beneficiario.StatusCode);
        Assert.False((await beneficiario.LeerAsync<EcosistemaScout.Api.Modulos.Miembros.Beneficiarios.BeneficiarioDetalle>()).Datos!.PuedeVerFicha);
    }
}
