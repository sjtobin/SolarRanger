"""
List all available collections on OpenEO backend
"""

from openeo import connect
import json

def main():
    con = connect("https://openeo.dataspace.copernicus.eu")
    
    print("Connected to:", con.root_url)
    print("\n" + "="*80)
    print("AVAILABLE COLLECTIONS")
    print("="*80 + "\n")
    
    collections = con.list_collections()
    
    # Look for solar/radiation related collections
    solar_related = []
    
    for col in collections:
        col_id = col.get('id', '')
        title = col.get('title', '')
        description = col.get('description', '')
        
        # Check if related to solar/radiation
        keywords = ['solar', 'radiation', 'irradiance', 'cams', 'sentinel']
        if any(kw in col_id.lower() or kw in title.lower() or kw in description.lower() 
               for kw in keywords):
            solar_related.append(col)
    
    print(f"Found {len(solar_related)} solar/radiation-related collections:\n")
    
    for col in solar_related:
        print(f"ID: {col.get('id')}")
        print(f"Title: {col.get('title', 'N/A')}")
        print(f"Description: {col.get('description', 'N/A')[:200]}...")
        
        # Show available bands
        if 'summaries' in col and 'eo:bands' in col['summaries']:
            bands = [b.get('name') for b in col['summaries']['eo:bands']]
            print(f"Bands: {', '.join(bands)}")
        
        print("-" * 80)
    
    # Also show all collection IDs for reference
    print("\n" + "="*80)
    print("ALL COLLECTION IDs")
    print("="*80)
    all_ids = [col.get('id') for col in collections]
    for cid in sorted(all_ids):
        print(f"  - {cid}")

if __name__ == "__main__":
    main()
