# Próxima fase: comparador de supermercados

Prioridad: desarrollo paralelo a la cobertura fotográfica, sin retrasar el objetivo del 100 %.

Requisito del propietario: cuando falte un ingrediente, mostrar dónde comprarlo más barato con precios actuales de cada supermercado.

- Empezar por Mallorca; ampliar a España.
- Comparar formatos, precio por kg/l/unidad, disponibilidad, ofertas y coste de cesta y receta.
- Mostrar fuente, ubicación y fecha/hora de consulta; nunca presentar precios antiguos o simulados como actuales.
- Investigar APIs oficiales, catálogos y fuentes autorizadas; respetar condiciones de uso y límites. No garantizar tiempo real donde la fuente no lo permita.
- Presupuesto adicional 0 EUR salvo autorización expresa.
- Integrar con despensa, ingredientes faltantes y lista de compra sin romper funciones existentes.
- Validar equivalencias de producto, cantidades, gastos de envío y cobertura antes de publicar.

## Primera implementación
Preparar enlaces de búsqueda por ingrediente y supermercado, diferenciados de ofertas verificadas. Añadir adaptadores de fuentes de precios progresivamente, con estado de disponibilidad y fecha de consulta. No mostrar importes ficticios ni afirmar cobertura en tiempo real sin verificación.
