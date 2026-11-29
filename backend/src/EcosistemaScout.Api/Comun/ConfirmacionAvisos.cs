namespace EcosistemaScout.Api.Comun;

/// <summary>
/// "PGS nunca impide registrar: avisa". Cuando una regla del PGS no se cumple (cupo de la unidad o del subgrupo,
/// edad máxima...), la API responde 409 con los avisos y no guarda. Si la persona confirma, el frontend repite
/// la petición con el encabezado <see cref="Encabezado"/> y se guarda igual.
/// </summary>
public static class ConfirmacionAvisos
{
    public const string Encabezado = "X-Confirmar-Avisos";

    public static bool Confirmado(HttpRequest peticion) =>
        peticion.Headers.TryGetValue(Encabezado, out var valor) && valor == "true";
}

/// <summary>Datos de la respuesta 409 que pide confirmar los avisos antes de guardar.</summary>
public record AvisosPorConfirmar(bool RequiereConfirmacion, IReadOnlyList<string> Avisos);
