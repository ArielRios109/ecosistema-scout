using EcosistemaScout.Api.Comun;
using EcosistemaScout.Api.Datos;
using EcosistemaScout.Api.Modulos.Base.Autorizacion;
using EcosistemaScout.Api.Modulos.Base.Configuracion;
using EcosistemaScout.Api.Modulos.Inventario;
using EcosistemaScout.Api.Modulos.Miembros;
using EcosistemaScout.Api.Modulos.Miembros.Beneficiarios;
using EcosistemaScout.Api.Modulos.Miembros.Unidades;
using EcosistemaScout.Api.Modulos.Miembros.Voluntarios;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EcosistemaScout.Api.Modulos.Base.Inicio;

public record ConteoRama(string Rama, int Beneficiarios);

public record CupoUnidad(long Id, string Nombre, string Rama, int Activos, int Maximo);

/// <summary>Cifras de Miembros según el alcance de quien consulta (Alcance nombra lo que ve: el grupo o sus unidades).</summary>
public record ResumenMiembros(
    string Alcance, long? UnidadId, int BeneficiariosActivos, int Voluntarios, IReadOnlyList<ConteoRama> PorRama,
    IReadOnlyList<CupoUnidad> Unidades, int FichasDesactualizadas, int SinFicha, int Egresos, int SobreEdadMaxima,
    int ImagenPendiente, int CertificadosPendientes);

public record PrestamoVencidoBreve(long BienId, string Bien, string Destinatario, DateOnly FechaDevolucionEsperada);

public record ResumenInventario(
    int Bienes, int PrestamosActivos, int PrestamosVencidos, IReadOnlyList<PrestamoVencidoBreve> Vencidos,
    int PereciblesPorVencer, int StockBajo, int ReservasProximas);

public record ResumenUsuarios(int Activos, int ConPasswordTemporal);

public record BeneficiarioDeApoderado(long Id, string Nombre, string Unidad, string Parentesco, string? AvisoEdad, string EstadoFicha);

/// <summary>Lo que muestra la página de inicio. Cada sección viene solo si el rol de la persona puede verla.</summary>
public record ResumenInicio(
    ResumenMiembros? Miembros, ResumenInventario? Inventario, ResumenUsuarios? Usuarios,
    IReadOnlyList<BeneficiarioDeApoderado>? MisBeneficiarios, bool FinanzasProximamente)
{
    /// <summary>Nombre del grupo (configuración), para la barra superior.</summary>
    public string? Grupo { get; init; }
}

/// <summary>Resumen de la página de inicio, armado según las políticas de cada módulo.</summary>
[ApiController]
[Route("api/base/inicio")]
[Authorize]
public class InicioController(
    AppDbContext db, IAuthorizationService autorizacion, IUsuarioActual usuarioActual, ServicioParametros parametros,
    ServicioAlcance alcance) : ControllerBase
{
    /// <summary>Unidades con este cupo ocupado o más se marcan como "cerca del máximo".</summary>
    public const int UmbralCupo = 28;

    [HttpGet]
    public async Task<ResponseData<ResumenInicio>> Obtener(CancellationToken ct)
    {
        // La comisión revisora ve las cifras agregadas de Miembros (sin datos personales), aunque no entre al módulo.
        var verMiembros = await PuedeAsync(Politicas.Miembros) || User.IsInRole(Roles.Revisor);
        var esApoderado = User.IsInRole(Roles.Apoderado);

        return ResponseData.Ok(new ResumenInicio(
            verMiembros ? await MiembrosAsync(ct) : null,
            await PuedeAsync(Politicas.Inventario) ? await InventarioAsync(ct) : null,
            await PuedeAsync(Politicas.Administracion) ? await UsuariosAsync(ct) : null,
            esApoderado ? await MisBeneficiariosAsync(ct) : null,
            await PuedeAsync(Politicas.Finanzas))
        {
            Grupo = await db.ConfiguracionGrupo.AsNoTracking().Select(c => c.NombreGrupo).FirstOrDefaultAsync(ct),
        });
    }

    private async Task<ResumenMiembros> MiembrosAsync(CancellationToken ct)
    {
        // Mismo alcance que el módulo: un dirigente de unidad ve solo sus unidades; los cargos de grupo, todo.
        var visible = await alcance.ObtenerAsync(ct);
        var p = await parametros.ObtenerAsync(ct);

        var unidades = db.Unidades.AsNoTracking().Where(u => u.Activa && (visible.TodoElGrupo || visible.Unidades.Contains(u.Id)));
        var activos = visible.Filtrar(db.Beneficiarios.AsNoTracking()).Where(b => b.Estado == EstadosBeneficiario.Activo);

        var cupos = await unidades
            .OrderBy(u => u.Nombre)
            .Select(u => new CupoUnidad(u.Id, u.Nombre, u.Rama, u.Beneficiarios.Count(b => b.Estado == EstadosBeneficiario.Activo), 0))
            .ToListAsync(ct);
        cupos = [.. cupos.Select(c => c with { Maximo = p.MaximoUnidad(c.Rama) })];
        var porRama = await activos
            .GroupBy(b => b.Unidad.Rama)
            .Select(g => new ConteoRama(g.Key, g.Count()))
            .ToListAsync(ct);

        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var voluntarios = await db.Voluntarios.CountAsync(v => v.Cargos.Any(c =>
            (c.FechaTermino == null || c.FechaTermino >= hoy)
            && (visible.TodoElGrupo || (c.UnidadId != null && visible.Unidades.Contains(c.UnidadId.Value)))), ct);

        var alcanceTexto = visible.TodoElGrupo ? "Todo el grupo"
            : cupos.Count == 0 ? "Sin unidad asignada"
            : string.Join(", ", cupos.Select(c => c.Nombre));
        return new ResumenMiembros(
            alcanceTexto,
            !visible.TodoElGrupo && cupos.Count == 1 ? cupos[0].Id : null,
            await activos.CountAsync(ct),
            voluntarios,
            [.. porRama.OrderBy(r => Ramas.Todas.ToList().IndexOf(r.Rama))],
            cupos,
            await AvisosBeneficiario.Filtrar(activos, AvisosBeneficiario.FichaDesactualizada, p).CountAsync(ct),
            await AvisosBeneficiario.Filtrar(activos, AvisosBeneficiario.SinFicha, p).CountAsync(ct),
            await AvisosBeneficiario.Filtrar(activos, AvisosBeneficiario.Egreso, p).CountAsync(ct),
            await AvisosBeneficiario.Filtrar(activos, AvisosBeneficiario.EdadMaxima, p).CountAsync(ct),
            await AvisosBeneficiario.Filtrar(activos, AvisosBeneficiario.ImagenPendiente, p).CountAsync(ct),
            await VoluntariosController.FiltrarCertificadosPendientes(
                db.Voluntarios.AsNoTracking().Where(v => visible.TodoElGrupo
                    || v.Cargos.Any(c => c.UnidadId != null && visible.Unidades.Contains(c.UnidadId.Value))),
                hoy, hoy.AddMonths(-ParametrosGrupo.MesesVigenciaCertificados)).CountAsync(ct));
    }

    private async Task<ResumenInventario> InventarioAsync(CancellationToken ct)
    {
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var activos = db.Prestamos.AsNoTracking().Where(p => p.FechaDevolucion == null);
        var vencidos = activos.Where(p => p.FechaDevolucionEsperada < hoy);

        return new ResumenInventario(
            await db.Bienes.CountAsync(b => !b.DadoDeBaja, ct),
            await activos.CountAsync(ct),
            await vencidos.CountAsync(ct),
            await vencidos
                .OrderBy(p => p.FechaDevolucionEsperada)
                .Take(5)
                .Select(p => new PrestamoVencidoBreve(p.BienId, p.Bien.Nombre, p.Destinatario, p.FechaDevolucionEsperada))
                .ToListAsync(ct),
            await BienesController.FiltrarAlerta(db.Bienes.Where(b => !b.DadoDeBaja), "vencimiento").CountAsync(ct),
            await BienesController.FiltrarAlerta(db.Bienes.Where(b => !b.DadoDeBaja), "stock").CountAsync(ct),
            await db.ReservasBien.CountAsync(r => r.Estado == EstadosReserva.Activa && r.FechaDesde >= hoy && r.FechaDesde <= hoy.AddDays(7), ct));
    }

    private async Task<ResumenUsuarios> UsuariosAsync(CancellationToken ct) =>
        new(await db.Users.CountAsync(u => u.Activo, ct), await db.Users.CountAsync(u => u.Activo && u.DebeCambiarPassword, ct));

    private async Task<IReadOnlyList<BeneficiarioDeApoderado>> MisBeneficiariosAsync(CancellationToken ct)
    {
        var p = await parametros.ObtenerAsync(ct);
        var hoy = DateOnly.FromDateTime(DateTime.Today);
        var vinculos = await db.BeneficiarioApoderado.AsNoTracking()
            .Where(v => v.Apoderado.UsuarioId == usuarioActual.Id && v.Beneficiario.Estado == EstadosBeneficiario.Activo)
            .OrderBy(v => v.Beneficiario.Nombres)
            .Select(v => new
            {
                v.BeneficiarioId,
                Nombre = v.Beneficiario.Nombres + " " + v.Beneficiario.Apellidos,
                Unidad = v.Beneficiario.Unidad.Nombre,
                v.Parentesco,
                v.Beneficiario.FechaNacimiento,
                FichaActualizada = v.Beneficiario.FichaMedica != null ? (DateTime?)v.Beneficiario.FichaMedica.UpdatedAt : null,
            })
            .ToListAsync(ct);

        return [.. vinculos.Select(v => new BeneficiarioDeApoderado(v.BeneficiarioId, v.Nombre, v.Unidad, v.Parentesco,
            p.AvisoEdad(BeneficiariosController.Edad(v.FechaNacimiento, hoy)), p.EstadoFicha(v.FichaActualizada)))];
    }

    private async Task<bool> PuedeAsync(string politica) => (await autorizacion.AuthorizeAsync(User, politica)).Succeeded;
}
