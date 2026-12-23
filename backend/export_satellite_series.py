"""Export a dated monthly Sentinel-2 series for the experimental forecast."""
import argparse
import csv
from datetime import date
from pathlib import Path

import ee
from main import USE_DUMMY_DATA


def export(lat, lng, radius, months, output):
    if USE_DUMMY_DATA:
        raise RuntimeError("Earth Engine authentication is unavailable")
    region = ee.Geometry.Point([lng, lat]).buffer(radius)
    now = date.today()
    end = ee.Date.fromYMD(now.year, now.month, 1)
    start = end.advance(-months, "month")
    collection = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                  .filterBounds(region).filterDate(start, end))

    def indices(image):
        scl = image.select("SCL")
        clear = scl.remap([4, 5, 6], [1, 1, 1], 0).eq(1)
        masked = image.updateMask(clear)
        return masked.normalizedDifference(["B8", "B4"]).rename("NDVI").addBands(
            masked.normalizedDifference(["B3", "B8"]).rename("NDWI"))

    def monthly(offset):
        begin = start.advance(ee.Number(offset), "month")
        images = collection.filterDate(begin, begin.advance(1, "month")).map(indices)
        empty = ee.Image.constant([0, 0]).rename(["NDVI", "NDWI"]).selfMask()
        composite = ee.Image(ee.Algorithms.If(images.size().gt(0), images.median(), empty))
        reducer = ee.Reducer.mean()
        stats = composite.reduceRegion(reducer, region, 20, maxPixels=1000000)
        coverage = composite.select("NDVI").mask().unmask(0, False).reduceRegion(
            reducer, region, 20, maxPixels=1000000).get("NDVI")
        return ee.Feature(None, {"date": begin.format("YYYY-MM-dd"), "ndvi": stats.get("NDVI"),
                                "ndwi": stats.get("NDWI"), "clear_fraction": coverage})

    features = ee.FeatureCollection(ee.List.sequence(0, months - 1).map(monthly)).getInfo()["features"]
    with output.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=["date", "ndvi", "ndwi", "clear_fraction"])
        writer.writeheader()
        writer.writerows(sorted((feature["properties"] for feature in features), key=lambda row: row["date"]))
    print(f"Exported {len(features)} calendar months to {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lat", type=float, required=True)
    parser.add_argument("--lng", type=float, required=True)
    parser.add_argument("--radius", type=int, default=100, choices=range(10, 251))
    parser.add_argument("--months", type=int, default=60, choices=range(30, 97))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not (-90 <= args.lat <= 90 and -180 <= args.lng <= 180):
        parser.error("Invalid coordinates")
    export(args.lat, args.lng, args.radius, args.months, args.output)
