using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Miembros;

/// <summary>
/// Aplica el alcance por unidad a toda ruta que apunte a un registro concreto: un beneficiario (y lo que cuelga de él:
/// contactos, apoderados, ficha, historial), una unidad o patrulla, un apoderado o un bien. Si queda fuera del alcance
/// de quien consulta, responde 404, como si no existiera. Los listados se filtran en cada controlador.
/// </summary>
public class FiltroAlcance(AppDbContext db, ServicioAlcance servicio) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext contexto, ActionExecutionDelegate siguiente)
    {
        var alcance = await servicio.ObtenerAsync(contexto.HttpContext.RequestAborted);
        if (!alcance.TodoElGrupo && !await VisibleAsync(contexto, alcance))
        {
            contexto.Result = new NotFoundObjectResult(ResponseData.Error("No se encontró el registro."));
            return;
        }
        await siguiente();
    }

    private async Task<bool> VisibleAsync(ActionExecutingContext contexto, Alcance alcance)
    {
        var valores = contexto.RouteData.Values;
        var controlador = valores["controller"] as string;
        var plantilla = contexto.ActionDescriptor.AttributeRouteInfo?.Template ?? "";
        var ct = contexto.HttpContext.RequestAborted;

        var beneficiarioId = Id(valores, "beneficiarioId") ?? (controlador == "Beneficiarios" ? Id(valores, "id") : null);
        if (beneficiarioId is not null)
        {
            var unidad = await db.Beneficiarios.Where(b => b.Id == beneficiarioId).Select(b => (long?)b.UnidadId).FirstOrDefaultAsync(ct);
            return unidad is null || alcance.Incluye(unidad.Value);
        }

        if (controlador == "Unidades")
        {
            var id = Id(valores, "id");
            long? unidad = plantilla.Contains("patrullas/{id")
                ? await db.Patrullas.Where(p => p.Id == id).Select(p => (long?)p.UnidadId).FirstOrDefaultAsync(ct)
                : Id(valores, "unidadId") ?? id;
            return unidad is null || alcance.Incluye(unidad.Value);
        }

        if (controlador == "Apoderados" && plantilla.Contains("apoderados/{id") && Id(valores, "id") is { } apoderadoId)
        {
            // Un apoderado se ve si está vinculado a un beneficiario de la unidad, o si aún no tiene vínculos.
            var unidades = await db.BeneficiarioApoderado.Where(v => v.ApoderadoId == apoderadoId)
                .Select(v => v.Beneficiario.UnidadId).ToListAsync(ct);
            return unidades.Count == 0 || unidades.Any(alcance.Incluye);
        }

        var bienId = Id(valores, "bienId") ?? (controlador == "Bienes" ? Id(valores, "id") : null);
        if (bienId is not null)
        {
            var bien = await db.Bienes.Where(b => b.Id == bienId).Select(b => new { b.UnidadId }).FirstOrDefaultAsync(ct);
            return bien?.UnidadId is not { } unidadBien || alcance.Incluye(unidadBien);
        }

        return true;
    }

    private static long? Id(RouteValueDictionary valores, string clave) =>
        valores.TryGetValue(clave, out var valor) && long.TryParse(valor?.ToString(), out var id) ? id : null;
}
