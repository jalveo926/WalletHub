using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using WalletHub.Data;
using WalletHub.Data.Interface;
using WalletHub.Data.Repository;
using WalletHub.Services;
using WalletHub.Services.Interface;
using QuestPDF.Infrastructure;

//Licencia para poder generar los PDFs
QuestPDF.Settings.License = LicenseType.Community;

const string migrationFlag = "--migrate-only";
var migrateOnly = args.Contains(migrationFlag);
var appArgs = args.Where(arg => arg != migrationFlag).ToArray();

var builder = WebApplication.CreateBuilder(appArgs);
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Configuración para la JWT
var key = builder.Configuration["Jwt:Key"];

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key))
        };

        // EVENTOS PERSONALIZADOS 
        //Esto es para que cuando intentes hacer cosas sin estar autenticado o autorizado te mande errores personalizados al front
        options.Events = new JwtBearerEvents
        {
            // Error de autenticación (token expirado o corrupto)
            OnAuthenticationFailed = context =>
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json";

                string mensaje = context.Exception is SecurityTokenExpiredException
                    ? "Tu sesión ha expirado. Por favor inicia sesión nuevamente."
                    : "El token enviado no es válido.";

                var respuesta = System.Text.Json.JsonSerializer.Serialize(new
                {
                    mensaje,
                    error = context.Exception.Message
                });

                return context.Response.WriteAsync(respuesta);
            },


            // No autenticado 401
            OnChallenge = context =>
            {
                // Si hay una excepción previa (como token expirado), NO vuelvas a escribir respuesta
                if (context.AuthenticateFailure != null)
                {
                    context.HandleResponse(); // evita que OnChallenge procese
                    return Task.CompletedTask;
                }

                context.HandleResponse(); // detiene respuesta por defecto

                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json";

                var respuesta = System.Text.Json.JsonSerializer.Serialize(new
                {
                    mensaje = "Debes iniciar sesión para acceder a este recurso.",
                    error = "Token no enviado, inválido o expirado."
                });

                return context.Response.WriteAsync(respuesta);
            },


            // Token válido pero sin permisos 403
            OnForbidden = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";

                var respuesta = System.Text.Json.JsonSerializer.Serialize(new
                {
                    mensaje = "No tienes permisos para ejecutar esta acción.",
                    error = "Acceso denegado."
                });

                return context.Response.WriteAsync(respuesta);
            }
        };


    });

//Personalización de SWAGGER para probar los tokens JWT
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Token JWT. Escribe: Bearer {tu token}", //Este mensaje sale en la pestaña arriba de los controladores en Swagger no es chatgpt >:c
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            new string[]{}
        }
    });
});
// Add services to the container.

builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
}); // Para que los enums se serialicen como strings en JSON
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Repositorios
builder.Services.AddScoped<ITransaccionRepository, TransaccionRepository>();
builder.Services.AddScoped<ICategoriaRepository, CategoriaRepository>();
builder.Services.AddScoped<IUsuarioRepository, UsuarioRepository>();
builder.Services.AddScoped<IReporteRepository, ReporteRepository>();

// Servicios
builder.Services.AddScoped<ITransaccionService, TransaccionService>();
builder.Services.AddScoped<ICategoriaService, CategoriaService>();
builder.Services.AddScoped<RegistrarUsuarioService>();
builder.Services.AddScoped<IPasswordHashService, PasswordHashService>();
builder.Services.AddScoped<LoginService>();
builder.Services.AddScoped<IReporteService, ReporteService>();
builder.Services.AddScoped<ICalculosService, CalculosService>();
builder.Services.AddScoped<IEstadisticasService, EstadisticasService>();
builder.Services.AddScoped<IReportePDFService, ReportePDFService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend",
        policy =>
        {
            policy.WithOrigins("http://127.0.0.1:5500") // Permitimos solo desde esta URL (LiveServer de VSCODE)


                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
});
var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// En Docker el HTTPS termina en el proxy; dentro de la red privada se usa HTTP.
if (app.Environment.IsDevelopment())
    app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/healthz", () => Results.Ok(new { status = "ok" })).AllowAnonymous();

if (migrateOnly)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    for (var intento = 1; ; intento++)
    {
        try
        {
            await db.Database.MigrateAsync();
            logger.LogInformation("Migraciones de WalletHub completadas.");
            return;
        }
        catch (Exception ex) when (intento < 12)
        {
            logger.LogWarning(ex, "Falló la migración (intento {Intento}/12).", intento);
            await Task.Delay(TimeSpan.FromSeconds(5));
        }
    }
}

app.Run();
