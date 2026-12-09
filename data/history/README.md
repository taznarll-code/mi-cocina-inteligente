# Histórico de precios

Cada captura conserva íntegramente el catálogo validado, con fecha UTC y huella SHA-256. El script `scripts/archive-market-catalog.py` evita duplicados idénticos y no modifica los precios activos. Las fechas de vigencia y las fuentes originales se conservan; una captura no acredita disponibilidad local ni precio actual. Ejecutar desde la raíz con `python3 scripts/archive-market-catalog.py`.
