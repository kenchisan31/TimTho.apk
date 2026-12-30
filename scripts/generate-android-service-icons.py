"""Generate Android vector drawables from the web service illustrations."""
import json
import pathlib
import subprocess
import xml.etree.ElementTree as ET

root = pathlib.Path(__file__).resolve().parents[1]
catalog = json.loads((root / "native-android/app/src/main/assets/services.json").read_text(encoding="utf-8"))
names = [s["name"] for group in catalog for s in group["sections"]]
js = 'global.window={};require(process.argv[1]);let s="";process.stdin.on("data",x=>s+=x);process.stdin.on("end",()=>process.stdout.write(JSON.stringify(JSON.parse(s).map(n=>window.serviceIcon(n)))));'
icons = json.loads(subprocess.run(["node", "-e", js, str(root / "public/service-picker.js")],
    input=json.dumps(names), text=True, encoding="utf-8", capture_output=True, check=True).stdout)
ns = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ns)
def attr(name): return "{" + ns + "}" + name
def num(x): return str(round(float(x), 3)).removesuffix(".0")
def path_data(el):
    a = el.attrib
    if el.tag == "path": return a["d"]
    if el.tag == "circle":
        x,y,r = (float(a[k]) for k in ("cx","cy","r"))
        return f"M{num(x-r)} {num(y)}a{num(r)} {num(r)} 0,1 0,{num(2*r)} 0a{num(r)} {num(r)} 0,1 0,{num(-2*r)} 0"
    if el.tag == "rect":
        x,y,w,h = (float(a.get(k,0)) for k in ("x","y","width","height"))
        r=min(float(a.get("rx",0)),w/2,h/2)
        return f"M{num(x+r)} {num(y)}h{num(w-2*r)}a{num(r)} {num(r)} 0,0 1,{num(r)} {num(r)}v{num(h-2*r)}a{num(r)} {num(r)} 0,0 1,{num(-r)} {num(r)}h{num(-w+2*r)}a{num(r)} {num(r)} 0,0 1,{num(-r)} {num(-r)}v{num(-h+2*r)}a{num(r)} {num(r)} 0,0 1,{num(r)} {num(-r)}z"
    return None
out = root / "native-android/app/src/main/res/drawable"
for i, svg in enumerate(icons):
    source = ET.fromstring(svg)
    vector = ET.Element("vector", {attr("width"):"64dp",attr("height"):"64dp",attr("viewportWidth"):"64",attr("viewportHeight"):"64"})
    def visit(el, inherited):
        styles = {**inherited, **el.attrib}
        d=path_data(el)
        if d:
            fill=styles.get("fill","none")
            ET.SubElement(vector,"path",{attr("pathData"):d,attr("fillColor"):("#00000000" if fill=="none" else fill),
                attr("strokeColor"):styles.get("stroke","#347bb6"),attr("strokeWidth"):styles.get("stroke-width","2.5"),
                attr("strokeLineCap"):"round",attr("strokeLineJoin"):"round"})
        for child in el: visit(child,styles)
    # The action badge is absent for these section illustrations.
    visit(source,{})
    ET.ElementTree(vector).write(out / f"service_icon_{i}.xml",encoding="utf-8",xml_declaration=True)
print(f"Generated {len(icons)} service icons")