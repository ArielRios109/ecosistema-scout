using System.ComponentModel.DataAnnotations;
using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Base.Configuracion;

public record ConfiguracionDto(
    string NombreGrupo, string? NumeroGrupo, string? Distrito, string? Zona,
    int MaximoPorUnidad, int MaximoSeisena, int MaximoPatrulla, int MesesVigenciaFicha,
    int EdadEgreso, int EdadMaxima, int MesesVigenciaImagen, int SemanasInscripcionImpaga);

public record SolicitudConfiguracion(
    [Required(ErrorMessage = "Ingresa el nombre del grupo.")][MaxLength(120, ErrorMessage = "El nombre admite hasta 120 caracteres.")] string NombreGrupo,
    [MaxLength(20, ErrorMessage = "El número admite hasta 20 caracteres.")] string? NumeroGrupo,
    [MaxLength(80, ErrorMessage = "El distrito admite hasta 80 caracteres.")] string? Distrito,
    [MaxLength(80, ErrorMessage = "La zona admite hasta 80 caracteres.")] string? Zona,
    [Range(1, 200, ErrorMessage = "El máximo por unidad debe estar entre 1 y 200.")] int MaximoPorUnidad,
    [Range(1, 50, ErrorMessage = "El máximo por seisena debe estar entre 1 y 50.")] int MaximoSeisena,
    [Range(1, 50, ErrorMessage = "El máximo por patrulla, comunidad o equipo debe estar entre 1 y 50.")] int MaximoPatrulla,
    [Range(1, 24, ErrorMessage = "La vigencia de la ficha médica debe estar entre 1 y 24 meses.")] int MesesVigenciaFicha,
    [Range(5, 30, ErrorMessage = "La edad de egreso debe estar entre 5 y 30 años.")] int EdadEgreso,
    [Range(5, 30, ErrorMessage = "La edad máxima debe estar entre 5 y 30 años.")] int EdadMaxima,
    [Range(1, 60, ErrorMessage = "La vigencia de la autorización de imagen debe estar entre 1 y 60 meses.")] int MesesVigenciaImagen,
    [Range(1, 52, ErrorMessage = "El plazo de inscripción impaga debe estar entre 1 y 52 semanas.")] int SemanasInscripcionImpaga);

/// <summary>Datos del grupo y reglas del PGS que cada grupo ajusta. Solo administración.</summary>
[ApiController]
[Route("api/base/configuracion")]
[Authorize(Policy = Politicas.Administracion)]
public class ConfiguracionController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ResponseData<ConfiguracionDto>> Obtener(CancellationToken ct) => ResponseData.Ok(Dto(await FilaAsync(ct)));

    [HttpPut]
    public async Task<IActionResult> Guardar(SolicitudConfiguracion solicitud, CancellationToken ct)
    {
        if (solicitud.EdadMaxima <= solicitud.EdadEgreso)
        {
            return BadRequest(ResponseData.Error("La edad máxima debe ser mayor que la edad de egreso."));
        }

        var c = await FilaAsync(ct);
        c.NombreGrupo = solicitud.NombreGrupo.Trim();
        c.NumeroGrupo = Limpio(solicitud.NumeroGrupo);
        c.Distrito = Limpio(solicitud.Distrito);
        c.Zona = Limpio(solicitud.Zona);
        c.MaximoPorUnidad = solicitud.MaximoPorUnidad;
        c.MaximoSeisena = solicitud.MaximoSeisena;
        c.MaximoPatrulla = solicitud.MaximoPatrulla;
        c.MesesVigenciaFicha = solicitud.MesesVigenciaFicha;
        c.EdadEgreso = solicitud.EdadEgreso;
        c.EdadMaxima = solicitud.EdadMaxima;
        c.MesesVigenciaImagen = solicitud.MesesVigenciaImagen;
        c.SemanasInscripcionImpaga = solicitud.SemanasInscripcionImpaga;
        await db.SaveChangesAsync(ct);
        return Ok(ResponseData.Ok(Dto(c), "Configuración guardada."));
    }

    /// <summary>La configuración es una sola fila; si aún no existe, se crea con los valores por defecto del PGS.</summary>
    private async Task<ConfiguracionGrupo> FilaAsync(CancellationToken ct)
    {
        var fila = await db.ConfiguracionGrupo.OrderBy(c => c.Id).FirstOrDefaultAsync(ct);
        if (fila is not null) return fila;
        fila = new ConfiguracionGrupo { NombreGrupo = "Grupo scout" };
        db.ConfiguracionGrupo.Add(fila);
        await db.SaveChangesAsync(ct);
        return fila;
    }

    private static ConfiguracionDto Dto(ConfiguracionGrupo c) => new(
        c.NombreGrupo, c.NumeroGrupo, c.Distrito, c.Zona, c.MaximoPorUnidad, c.MaximoSeisena, c.MaximoPatrulla,
        c.MesesVigenciaFicha, c.EdadEgreso, c.EdadMaxima, c.MesesVigenciaImagen, c.SemanasInscripcionImpaga);

    private static string? Limpio(string? texto) => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
}
