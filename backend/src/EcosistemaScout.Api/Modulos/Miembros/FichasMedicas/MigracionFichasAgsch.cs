using EcosistemaScout.Api.Datos;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros.FichasMedicas;

/// <summary>
/// Pasa las fichas guardadas con los campos sueltos de antes al formato completo de la AGSCH. Los datos están cifrados,
/// así que no se puede hacer con SQL: se descifran aquí, se arma la ficha y se guarda cifrada. Se actualiza solo esa
/// columna, sin tocar la fecha del último cambio, para que la vigencia de cada ficha siga siendo la misma.
/// Corre al iniciar la API y no hace nada si ya no quedan fichas por pasar.
/// </summary>
public static class MigracionFichasAgsch
{
    public static async Task EjecutarAsync(AppDbContext db, CifradoFichaMedica cifrado, ILogger log)
    {
        if (!db.Database.IsRelational()) return;

        var pendientes = await db.FichasMedicas.AsNoTracking().Where(f => f.Formulario == null).ToListAsync();
        foreach (var f in pendientes)
        {
            var formulario = FormatoFichaAgsch.DesdeCampos(
                cifrado.Descifrar(f.Prevision), cifrado.Descifrar(f.GrupoSanguineo), cifrado.Descifrar(f.Alergias),
                cifrado.Descifrar(f.Enfermedades), cifrado.Descifrar(f.Medicamentos), cifrado.Descifrar(f.RestriccionesAlimentarias),
                cifrado.Descifrar(f.NecesidadesEmocionales), DateOnly.FromDateTime(f.UpdatedAt));
            var json = cifrado.Cifrar(FormatoFichaAgsch.Serializar(formulario));
            await db.FichasMedicas.Where(x => x.Id == f.Id && x.Formulario == null)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Formulario, json));
        }
        if (pendientes.Count > 0) log.LogInformation("Fichas médicas pasadas al formato AGSCH: {Fichas}.", pendientes.Count);
    }
}
