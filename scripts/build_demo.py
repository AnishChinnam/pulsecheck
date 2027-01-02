"""Build a browser-only replay from a temporary, synthetic FastAPI database."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import shutil
import tempfile

from fastapi.testclient import TestClient
from pulsecheck.api import create_app
from pulsecheck.models import ProbeResult

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "site"
SRC = ROOT / "pulsecheck/static"


def snapshots():
    with tempfile.TemporaryDirectory() as tmp:
        app = create_app(Path(tmp)/"demo.db", demo=True, public_demo=True, scheduler=False)
        with TestClient(app) as client:
            now = datetime.now(timezone.utc)
            urls = ["/api/summary", "/api/incidents"]
            urls += [f"/api/analytics?hours={n}" for n in (1,6,24,168)]
            urls += [f"/api/monitors/{i}" for i in (1,2,3)]
            for stage, minutes in enumerate((range(1435,25,-5), (24,19,14), (9,4))):
                for age in minutes:
                    for i,base in enumerate((22,55,86),1):
                        ok = stage != 1 or i != 2
                        app.state.store.record(ProbeResult(
                            i,(now-timedelta(minutes=age)).isoformat(),ok,
                            base+(age*i)%23+(170 if i==2 and age in (85,80) else 0),200 if ok else 503,1,None if ok else "HTTP 503"))
                data={}
                for url in urls:
                    response=client.get(url)
                    response.raise_for_status()
                    data[url]=response.json()
                csv=client.get("/api/export.csv")
                csv.raise_for_status()
                (OUT/f"checks-{stage}.csv").write_bytes(csv.content)
                yield data


def main():
    OUT.mkdir(exist_ok=True)
    states=list(snapshots())
    for f in ("cover.js", "motion.js", "motion.css", "display.ttf", "display-OFL.txt", "entrance.js", "frontend-notices.txt", "planet.js", "trends.js", "style.css","studio.css","manrope.woff2","plex.woff2","ibm-plex-sans-LICENSE.txt","skyline.jpg","Manrope-LICENSE.txt"):
        shutil.copyfile(SRC/f,OUT/f)
    html=(SRC/"index.html").read_text().replace('/static/','./').replace('href="/"','href="./"')
    html=html.replace('href="/docs"','href="https://pulsecheck-anish.onrender.com/"').replace('API docs','Live backend')
    html=html.replace('Service health</h1>', 'Incident replay</h1>')
    html=html.replace('href="/api/export.csv"', 'id="csv" download href="checks-0.csv"')
    html=html.replace('Run checks now','Simulate outage')
    html=html.replace('<div class="health-banner"', '<p class="replay-note">The browser replay starts fresh on reload. The live backend can take a minute to wake and may show little history after a restart. <a href="https://github.com/AnishChinnam/pulsecheck/blob/gh-pages/field-report.md">View measured site availability ↗</a></p><div class="health-banner"')
    html=html.replace('id="auto-refresh"', 'id="auto-refresh" hidden style="display:none"')
    html=html.replace('Demo controls affect shared sample services.', 'The replay runs in your browser.')
    (OUT/'index.html').write_text(html)
    script=(SRC/'app.js').read_text()
    script=script[:script.index('async function request')]+'const states='+json.dumps(states)+""";
let stage=0;
async function request(url){
  if(!Object.hasOwn(states[stage],url))throw Error('Outside this replay');
  return states[stage][url];
}
"""+script[script.index('function message'):]
    script=script.replace("!report.demo","true").replace("!report.public_demo","true")
    script=script.replace('Fixed-delay checks every ${report.interval_seconds}s.', 'Sampled at five-minute intervals.')
    script=script[:script.index("$('run').onclick")]+"""
$('run').onclick=async()=>{
  stage=(stage+1)%3;
  $('run').textContent=['Simulate outage','Restore service','Reset replay'][stage];
  $('csv').href='checks-'+stage+'.csv';
  await refresh();
};
"""+script[script.index("$('monitor-search').oninput"):]
    (OUT/'app.js').write_text(script.split('refresh();setInterval')[0]+'refresh();')
    (OUT/'.nojekyll').touch()


if __name__=='__main__':
    main()
