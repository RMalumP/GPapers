//! cargo run --example convertir -- doc.docx '{"estilo":null}' carpeta_salida
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let docx = std::fs::read(&a[1]).expect("docx");
    let r = gpapers_conversor::convertir(&docx, a.get(2).map(|s| s.as_bytes()).unwrap_or(b"")).unwrap_or_else(|e| panic!("{e}"));
    let j: serde_json::Value = serde_json::from_slice(&r).unwrap();
    if let Some(dir) = a.get(3) {
        std::fs::create_dir_all(format!("{dir}/imagenes")).unwrap();
        std::fs::write(format!("{dir}/main.typ"), j["typ"].as_str().unwrap()).unwrap();
        for i in j["imagenes"].as_array().unwrap() {
            let b = gpapers_conversor::parte(&docx, i["parte"].as_str().unwrap().as_bytes()).unwrap();
            std::fs::write(format!("{dir}/{}", i["archivo"].as_str().unwrap()), b).unwrap();
        }
    }
    println!("{}", serde_json::to_string_pretty(&j).unwrap());
}
