"""Read only commercial columns from the official Open Prices Parquet export."""
import datetime as dt
import json
import sys
import pyarrow.parquet as pq
import pyarrow.dataset as ds

def main():
    source, output = sys.argv[1:3]
    today = dt.date.today()
    days = int(sys.argv[3]) if len(sys.argv) > 3 else 365
    if not 1 <= days <= 365:
        raise ValueError('Invalid history window')
    fields = ['id','type','product_code','product_name','price','price_per','currency','duplicate_of','price_is_discounted','date','location_id','location_type','location_osm_address_country_code','location_osm_address_postcode','location_osm_address_city','location_osm_name','location_osm_brand','product_product_name','product_quantity']
    dataset = ds.dataset(source, format='parquet')
    missing = set(fields) - set(dataset.schema.names)
    if missing:
        raise ValueError(f'Missing export columns: {sorted(missing)}')
    expr = (ds.field('location_osm_address_country_code') == 'ES') & (ds.field('currency') == 'EUR') & (ds.field('date') >= today - dt.timedelta(days=days)) & (ds.field('date') <= today) & (ds.field('price_is_discounted') == False) & ds.field('duplicate_of').is_null()
    rows = []
    for batch in dataset.to_batches(columns=fields, filter=expr, batch_size=4096):
        rows.extend(batch.to_pylist())
        if len(rows) > 50000:
            raise ValueError('Spanish export exceeds bounded import limit')
    rows.sort(key=lambda r: (not str(r.get('location_osm_address_postcode') or '').startswith('07'), -r['date'].toordinal(), r['id']))
    with open(output, 'w', encoding='utf8') as f:
        json.dump(rows, f, ensure_ascii=False, default=str)
    print(json.dumps({'spanishRows':len(rows),'balearicRows':sum(str(r.get('location_osm_address_postcode') or '').startswith('07') for r in rows)}))

if __name__ == '__main__':
    main()
