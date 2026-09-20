# Sai Ram's .NET Portfolio

A personal portfolio for Naga Veera Sai Ram (Sairam Chikkala), built with C# and ASP.NET Core Razor Pages on .NET 10. It presents experience, projects, education, certifications, a downloadable resume, and a chat assistant in a responsive dark interface.

## How we built it

1. **Razor Pages:** Templates in `Pages/` provide the home page and dedicated About, Experience, Projects, Education, Certifications, Contact, and Privacy pages. A shared layout supplies navigation, footer, and the assistant panel.
2. **Custom design:** `wwwroot/css/site.css` defines responsive layouts, typography, colors, portrait treatments, and animations. The current interface uses custom CSS and vanilla JavaScript, with no frontend package install or bundler required.
3. **Interactions:** `wwwroot/js/site.js` handles mobile navigation, scroll reveals, back-to-top navigation, and chat requests. The Gaddr section uses a Canvas orb animation adapted from a user-supplied Gaddr BrandOrbs package.
4. **Presentation modes:** Forge (`?mode=forge`, the default) enables motion effects. Pencil (`?mode=pencil`) provides a static presentation. The frontend also checks the browser's reduced-motion preference.
5. **Chat API:** The browser posts to `POST /api/chat/response`. `Controllers/ChatController.cs` forwards the message through `IHttpClientFactory` to an Ollama-compatible `/api/chat` endpoint. The model named in the source is `minimax-m2.7:cloud`; access depends on the selected Ollama service.
6. **Verification and deployment:** Playwright browser scripts cover routes, viewports, interactions, motion, and screenshots. A PowerShell script measures local load timings. A multi-stage Dockerfile packages the .NET app, and Railway is configured to use it.

The current project has no additional NuGet `PackageReference` entries and no database. Content is maintained in Razor pages and static assets.

## Tools and open-source foundations

| Tool or project | Role |
| --- | --- |
| [ASP.NET Core](https://github.com/dotnet/aspnetcore) and [.NET](https://github.com/dotnet/runtime) | C# runtime, Razor Pages, HTTP API, Kestrel, and static assets |
| [Ollama](https://github.com/ollama/ollama) | External chat integration; the service and model are not bundled |
| [Playwright](https://github.com/microsoft/playwright) | Browser audits, interaction checks, and screenshot capture |
| [PowerShell](https://github.com/PowerShell/PowerShell) | Local performance measurement script |
| [Git](https://git-scm.com/) and GitHub | Version control, source hosting, and the build workflow |
| Docker and Railway | Container build and hosting configuration |
| OpenAI Codex | Assistance with this repository's publication, documentation, and build preparation |

Node.js/npm are needed only for optional Playwright CLI tooling. Bootstrap and jQuery existed in older generated output but are not used by the current layout and are not included in this clean publication. Development tools and hosting services have their own terms; they are not all open-source dependencies.

## Run locally

Install the **.NET 10 SDK**, then:

```powershell
git clone https://github.com/sairam1200/dotnet-portfolio.git
cd dotnet-portfolio
dotnet restore
dotnet run --launch-profile http
```

Open `http://localhost:5283/?mode=forge` or `http://localhost:5283/?mode=pencil`.

### Optional chat service

Set the backend URL before starting the app:

```powershell
$env:OLLAMA_URL = "http://localhost:11434"
dotnet run --launch-profile http
```

Your Ollama-compatible service must support the model named in `ChatController.cs`; adjust it there if using a different model. The existing controller has a development tunnel fallback, so explicitly set `OLLAMA_URL` for your environment. Chat submissions are forwarded to that service. The portfolio pages work without the chat service; unavailable chat requests receive a temporary-unavailability response.

## Build and deploy

```powershell
dotnet build -c Release
dotnet publish -c Release -o out/portfolio
dotnet out/portfolio/MyPortforlioWebsite.dll --urls http://localhost:8080
```

Or use the .NET 10 Dockerfile:

```powershell
docker build -t dotnet-portfolio .
docker run --rm -p 8080:8080 -e OLLAMA_URL=http://host.docker.internal:11434 dotnet-portfolio
```

The Docker backend address above is for Docker Desktop; configure an address reachable from your container elsewhere. `railway.toml` selects the Dockerfile. The older `nixpacks.toml` targets .NET 9 and is retained as legacy configuration; use the Dockerfile for this .NET 10 project.

### Vercel deployment

`vercel.json` explicitly defines the portfolio as a container service, builds it with the root-level `Dockerfile.vercel`, and routes all requests to it. The normal `Dockerfile` remains available for Railway and other Docker hosts. Keep the root directory at the repository root and the build/output/install overrides disabled.

The container listens on Vercel's `PORT` environment variable, defaulting to port 80. Set `OLLAMA_URL` in Vercel's environment settings to configure chat. Pushes to `main` trigger production deployments through the connected GitHub repository.

An ordinary import without `Dockerfile.vercel` does not compile or run the .NET app and can appear Ready while returning `404 NOT_FOUND`. See [Vercel's container image documentation](https://vercel.com/docs/functions/container-images) for the container deployment contract. Container support is currently beta.

## Browser checks

Scripts in `scripts/` cover desktop, tablet, and mobile sizes, both presentation modes, navigation and chat interactions, motion, and screenshots. Most JavaScript files are Playwright `async page => ...` callbacks for CLI `run-code`, rather than standalone Node.js programs. Several capture scripts reference local design files and need their paths adjusted on another machine.

For the existing timing check, start the published app on port 5173 in one terminal:

```powershell
dotnet out/portfolio/MyPortforlioWebsite.dll --urls http://127.0.0.1:5173
```

Then, with Node.js/npm and the Playwright browser prerequisites available:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/measure-pages.ps1 -BaseUrl http://127.0.0.1:5173
```

The script warms each route, records five `loadEventEnd` samples, and reports whether all samples are below 50 ms. This is a local timing target, not a production guarantee; inspect the returned `gate` value. GitHub Actions separately restores and builds the project on pushes and pull requests.

## Project layout

```text
Controllers/       Chat API
Pages/             Razor pages and shared layout
Properties/        Local launch profiles
wwwroot/css/       Custom styles
wwwroot/js/        Site interactions and Canvas orb animation
wwwroot/images/    Portraits, illustrations, logos, and photo credits
wwwroot/files/     Downloadable resume
scripts/           Browser audits, captures, and timing tooling
.github/workflows/ Build workflow
Program.cs         Application services and routes
Dockerfile         .NET 10 container build
```

## Asset credits and reuse

- The industrial automation photograph is by **Homa Appliances on Unsplash**. See the [source and attribution record](wwwroot/images/automation-case-study-source.md). It is illustrative imagery, not a photograph documenting the owner's project.
- `wwwroot/js/gaddr-brand-orb.js` identifies its source as the user-supplied **Gaddr BrandOrbs** package. No separate license for that supplied package is included here.
- Portraits, resume content, company logos, and brand assets are portfolio material; this repository does not declare them freely reusable.
- Upstream software retains its own licenses. No project-wide open-source license has been selected for this portfolio.

This repository starts with a clean source snapshot. Build binaries, old publish output, temporary screenshots, and the previous repository's Git history are excluded.
