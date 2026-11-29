using EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

namespace EcosistemaScout.Tests;

/// <summary>Paso de las fichas antiguas (campos sueltos) al formato AGSCH, como lo hace la migración al iniciar la API.</summary>
public class FormatoFichaAgschTests
{
    [Fact]
    public void FichaAntigua_PasaAlFormatoAgsch_SinPerderDatos()
    {
        var formulario = FormatoFichaAgsch.DesdeCampos("Isapre Colmena", "o+", "Penicilina", "Asma leve", "Salbutamol",
            "Celíaco", "Le cuesta separarse de su familia", new DateOnly(2026, 9, 1));

        var resumen = FormatoFichaAgsch.Resumen(formulario);
        var deVuelta = FormatoFichaAgsch.Deserializar(FormatoFichaAgsch.Serializar(formulario))!;

        Assert.Empty(FormatoFichaAgsch.Validar(formulario));
        Assert.Equal(("Isapre Colmena", "O+", "Penicilina", "Asma leve", "Salbutamol", "Celíaco", "Le cuesta separarse de su familia"), resumen);
        Assert.Equal(["otra"], deVuelta.Enfermedades);
        Assert.Equal(new DateOnly(2026, 9, 1), deVuelta.FechaLlenado);
    }
}
