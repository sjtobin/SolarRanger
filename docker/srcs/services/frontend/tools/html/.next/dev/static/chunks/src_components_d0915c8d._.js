(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/src/components/Map/MapControls.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>MapControls
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/mapbox-gl/dist/mapbox-gl.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$mapbox$2f$mapbox$2d$gl$2d$geocoder$2f$lib$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@mapbox/mapbox-gl-geocoder/lib/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/stores/useMapStore.ts [app-client] (ecmascript)");
var _s = __turbopack_context__.k.signature();
"use client";
;
;
;
;
;
function MapControls() {
    _s();
    const { map } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"])();
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "MapControls.useEffect": ()=>{
            if (!map) return;
            // Add geocoder control (search)
            if (!map.hasControl("geocoder")) {
                // Initialize the geocoder
                const geocoder = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$mapbox$2f$mapbox$2d$gl$2d$geocoder$2f$lib$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"]({
                    accessToken: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].accessToken || ("TURBOPACK compile-time value", "pk.eyJ1IjoidHRoYWphbiIsImEiOiJjbWxnbWNlM3gwMGZsM2RxdWYzNG85cnlpIn0.8wzby4Oy9bDS0JXxObs6DQ") || "",
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    mapboxgl: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"],
                    countries: 'de',
                    marker: true,
                    placeholder: 'Search city...'
                });
                map.addControl(geocoder, "top-left");
                // Fix accessibility: add id and name to geocoder input
                const geocoderInput = document.querySelector('.mapboxgl-ctrl-geocoder input');
                if (geocoderInput) {
                    geocoderInput.id = 'geocoder-search-input';
                    geocoderInput.name = 'geocoder-search';
                }
            // Add a class to identify the geocoder control for checking existence
            // (MapboxGeocoder doesn't strictly follow the IControl interface for ID, so we track it via map state if needed, but checking the container is harder. 
            // A better way is to attach the 'geocoder' id manually if the library allows, or just check if the element exists in DOM or rely on the fact we only run this once per map instance)
            // With React 18 strict mode, this might run twice.
            // Mapbox GL JS `addControl` throws if added twice, but `hasControl` usually checks by instance reference which we don't have for clean up here easily without refs.
            // However, standard controls are checked by string/type. Geocoder is custom.
            // A safe pattern is usually creating it outside or using a ref to track if added.
            }
            // Add navigation controls (zoom, rotate, pitch)
            if (!map.hasControl("navigation")) {
                const nav = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].NavigationControl({
                    visualizePitch: true
                });
                map.addControl(nav, "top-right");
            }
            // Add geolocate control (find my location)
            if (!map.hasControl("geolocate")) {
                const geolocate = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].GeolocateControl({
                    positionOptions: {
                        enableHighAccuracy: true
                    },
                    trackUserLocation: true,
                    showUserHeading: true
                });
                map.addControl(geolocate, "top-right");
            }
            // Add scale control
            if (!map.hasControl("scale")) {
                const scale = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$mapbox$2d$gl$2f$dist$2f$mapbox$2d$gl$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].ScaleControl({
                    maxWidth: 80,
                    unit: 'metric'
                });
                map.addControl(scale, "bottom-right");
            }
        }
    }["MapControls.useEffect"], [
        map
    ]);
    return null; // This component handles side effects on the map instance
}
_s(MapControls, "/ajkDAOYdyUVbVmCZnnbrAbJZGA=", false, function() {
    return [
        __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"]
    ];
});
_c = MapControls;
var _c;
__turbopack_context__.k.register(_c, "MapControls");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Map/LazyMap3D.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>LazyMap3D
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$shared$2f$lib$2f$app$2d$dynamic$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/shared/lib/app-dynamic.js [app-client] (ecmascript)");
;
'use client';
;
;
const Map3D = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$shared$2f$lib$2f$app$2d$dynamic$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(()=>__turbopack_context__.A("[project]/src/components/Map/Map3D.tsx [app-client] (ecmascript, next/dynamic entry, async loader)"), {
    loadableGenerated: {
        modules: [
            "[project]/src/components/Map/Map3D.tsx [app-client] (ecmascript, next/dynamic entry)"
        ]
    },
    ssr: false,
    loading: ()=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "w-full h-full bg-muted/10 animate-pulse flex items-center justify-center",
            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                className: "text-muted-foreground",
                children: "Loading Map..."
            }, void 0, false, {
                fileName: "[project]/src/components/Map/LazyMap3D.tsx",
                lineNumber: 9,
                columnNumber: 7
            }, ("TURBOPACK compile-time value", void 0))
        }, void 0, false, {
            fileName: "[project]/src/components/Map/LazyMap3D.tsx",
            lineNumber: 8,
            columnNumber: 5
        }, ("TURBOPACK compile-time value", void 0))
});
_c = Map3D;
function LazyMap3D(props) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(Map3D, {
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/Map/LazyMap3D.tsx",
        lineNumber: 15,
        columnNumber: 10
    }, this);
}
_c1 = LazyMap3D;
var _c, _c1;
__turbopack_context__.k.register(_c, "Map3D");
__turbopack_context__.k.register(_c1, "LazyMap3D");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Map/PolygonDrawer.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "PolygonDrawer",
    ()=>PolygonDrawer,
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$mapbox$2f$mapbox$2d$gl$2d$draw$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@mapbox/mapbox-gl-draw/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$turf$2f$area$2f$dist$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@turf/area/dist/esm/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$turf$2f$boolean$2d$valid$2f$dist$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@turf/boolean-valid/dist/esm/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/stores/useMapStore.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/sonner/dist/index.mjs [app-client] (ecmascript)");
var _s = __turbopack_context__.k.signature();
'use client';
;
;
;
;
;
;
;
// Custom styles for the polygon
const DRAW_STYLES = [
    // Polygon fill - active
    {
        id: 'gl-draw-polygon-fill-active',
        type: 'fill',
        filter: [
            'all',
            [
                '==',
                'active',
                'true'
            ],
            [
                '==',
                '$type',
                'Polygon'
            ]
        ],
        paint: {
            'fill-color': '#3B82F6',
            'fill-opacity': 0.3
        }
    },
    // Polygon fill - inactive
    {
        id: 'gl-draw-polygon-fill-inactive',
        type: 'fill',
        filter: [
            'all',
            [
                '==',
                'active',
                'false'
            ],
            [
                '==',
                '$type',
                'Polygon'
            ]
        ],
        paint: {
            'fill-color': '#3B82F6',
            'fill-opacity': 0.2
        }
    },
    // Polygon outline - active
    {
        id: 'gl-draw-polygon-stroke-active',
        type: 'line',
        filter: [
            'all',
            [
                '==',
                'active',
                'true'
            ],
            [
                '==',
                '$type',
                'Polygon'
            ]
        ],
        paint: {
            'line-color': '#3B82F6',
            'line-width': 3
        }
    },
    // Polygon outline - inactive
    {
        id: 'gl-draw-polygon-stroke-inactive',
        type: 'line',
        filter: [
            'all',
            [
                '==',
                'active',
                'false'
            ],
            [
                '==',
                '$type',
                'Polygon'
            ]
        ],
        paint: {
            'line-color': '#3B82F6',
            'line-width': 2
        }
    },
    // Vertex point halos
    {
        id: 'gl-draw-polygon-and-line-vertex-halo-active',
        type: 'circle',
        filter: [
            'all',
            [
                '==',
                'meta',
                'vertex'
            ],
            [
                '==',
                '$type',
                'Point'
            ]
        ],
        paint: {
            'circle-radius': 7,
            'circle-color': '#FFF'
        }
    },
    // Vertex points
    {
        id: 'gl-draw-polygon-and-line-vertex-active',
        type: 'circle',
        filter: [
            'all',
            [
                '==',
                'meta',
                'vertex'
            ],
            [
                '==',
                '$type',
                'Point'
            ]
        ],
        paint: {
            'circle-radius': 5,
            'circle-color': '#3B82F6'
        }
    },
    // Midpoint
    {
        id: 'gl-draw-polygon-midpoint',
        type: 'circle',
        filter: [
            'all',
            [
                '==',
                'meta',
                'midpoint'
            ],
            [
                '==',
                '$type',
                'Point'
            ]
        ],
        paint: {
            'circle-radius': 4,
            'circle-color': '#3B82F6'
        }
    },
    // Line during drawing
    {
        id: 'gl-draw-line-active',
        type: 'line',
        filter: [
            'all',
            [
                '==',
                '$type',
                'LineString'
            ],
            [
                '!=',
                'mode',
                'static'
            ]
        ],
        paint: {
            'line-color': '#3B82F6',
            'line-dasharray': [
                0.5,
                2
            ],
            'line-width': 2
        }
    }
];
function PolygonDrawer({ map, onPolygonComplete, onPolygonUpdate, onPolygonDelete, maxAreaHectares = 1000, enabled = true }) {
    _s();
    const drawRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    // Use refs to hold the latest callback values without causing re-renders
    const onPolygonCompleteRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(onPolygonComplete);
    const onPolygonUpdateRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(onPolygonUpdate);
    const onPolygonDeleteRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(onPolygonDelete);
    const maxAreaHectaresRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(maxAreaHectares);
    // Keep refs up to date
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "PolygonDrawer.useEffect": ()=>{
            onPolygonCompleteRef.current = onPolygonComplete;
            onPolygonUpdateRef.current = onPolygonUpdate;
            onPolygonDeleteRef.current = onPolygonDelete;
            maxAreaHectaresRef.current = maxAreaHectares;
        }
    }["PolygonDrawer.useEffect"], [
        onPolygonComplete,
        onPolygonUpdate,
        onPolygonDelete,
        maxAreaHectares
    ]);
    // Calculate area in hectares from a GeoJSON feature
    const calculateAreaHectares = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "PolygonDrawer.useCallback[calculateAreaHectares]": (feature)=>{
            // @turf/area returns area in square meters
            const areaM2 = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$turf$2f$area$2f$dist$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(feature);
            // Convert to hectares (1 hectare = 10,000 m²)
            return areaM2 / 10000;
        }
    }["PolygonDrawer.useCallback[calculateAreaHectares]"], []);
    // Initialize MapboxDraw - only when map or enabled changes
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "PolygonDrawer.useEffect": ()=>{
            if (!map || !enabled) return;
            // Create draw control
            const draw = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$mapbox$2f$mapbox$2d$gl$2d$draw$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"]({
                displayControlsDefault: false,
                controls: {
                    polygon: true,
                    trash: true
                },
                defaultMode: 'simple_select',
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                styles: DRAW_STYLES
            });
            drawRef.current = draw;
            // Add control to map
            map.addControl(draw, 'top-left');
            // Restore existing polygon from store if exists
            const { selectedPolygon } = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"].getState();
            if (selectedPolygon) {
                const feature = {
                    id: 'restored-polygon',
                    type: 'Feature',
                    properties: {},
                    geometry: selectedPolygon
                };
                // Restore polygon after map becomes idle (all rendering complete)
                const restorePolygon = {
                    "PolygonDrawer.useEffect.restorePolygon": ()=>{
                        // Check if draw control is still valid
                        if (!draw) return;
                        try {
                            const featureIds = draw.add(feature);
                            // Auto-select the restored polygon (so trash button works like newly drawn)
                            if (featureIds && featureIds.length > 0) {
                                draw.changeMode('simple_select', {
                                    featureIds
                                });
                            }
                            // Fly to the polygon location
                            const coords = selectedPolygon.coordinates[0];
                            const centerLng = coords.reduce({
                                "PolygonDrawer.useEffect.restorePolygon": (sum, c)=>sum + c[0]
                            }["PolygonDrawer.useEffect.restorePolygon"], 0) / coords.length;
                            const centerLat = coords.reduce({
                                "PolygonDrawer.useEffect.restorePolygon": (sum, c)=>sum + c[1]
                            }["PolygonDrawer.useEffect.restorePolygon"], 0) / coords.length;
                            map.flyTo({
                                center: [
                                    centerLng,
                                    centerLat
                                ],
                                zoom: 16,
                                duration: 1000
                            });
                        } catch (e) {
                            console.warn('Failed to restore polygon:', e);
                        }
                    }
                }["PolygonDrawer.useEffect.restorePolygon"];
                // Use 'idle' event - fires when map has finished all rendering
                // This ensures MapboxDraw has fully initialized its sources
                map.once('idle', restorePolygon);
            }
            // Handle draw.create event
            const handleDrawCreate = {
                "PolygonDrawer.useEffect.handleDrawCreate": (e)=>{
                    const feature = e.features[0];
                    if (!feature || feature.geometry.type !== 'Polygon') return;
                    const areaHectares = calculateAreaHectares(feature);
                    // Validate polygon
                    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$turf$2f$boolean$2d$valid$2f$dist$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(feature)) {
                        if (drawRef.current && feature.id) {
                            drawRef.current.delete(feature.id);
                        }
                        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["toast"].error('Invalid Area', {
                            description: 'Polygon is self-intersecting or invalid'
                        });
                        return;
                    }
                    if (areaHectares > maxAreaHectaresRef.current) {
                        if (drawRef.current && feature.id) {
                            drawRef.current.delete(feature.id);
                        }
                        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["toast"].error('Invalid Area', {
                            description: `Area exceeds maximum limit of ${maxAreaHectaresRef.current} hectares (current: ${areaHectares.toFixed(2)} ha)`
                        });
                        return;
                    }
                    const bounds = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["MAP_CONFIG"].maxBounds;
                    const coords = feature.geometry.coordinates[0];
                    const isWithinBounds = coords.every({
                        "PolygonDrawer.useEffect.handleDrawCreate.isWithinBounds": (coord)=>coord[0] >= bounds[0][0] && coord[0] <= bounds[1][0] && coord[1] >= bounds[0][1] && coord[1] <= bounds[1][1]
                    }["PolygonDrawer.useEffect.handleDrawCreate.isWithinBounds"]);
                    if (!isWithinBounds) {
                        if (drawRef.current && feature.id) {
                            drawRef.current.delete(feature.id);
                        }
                        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["toast"].error('Invalid Area', {
                            description: 'Polygon must be within Germany bounds'
                        });
                        return;
                    }
                    // Update store - use getState to avoid dependency on hook
                    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"].getState().setSelectedPolygon(feature.geometry, areaHectares);
                    // Call callback using ref
                    onPolygonCompleteRef.current?.(feature.geometry, areaHectares);
                }
            }["PolygonDrawer.useEffect.handleDrawCreate"];
            // Handle draw.update event
            const handleDrawUpdate = {
                "PolygonDrawer.useEffect.handleDrawUpdate": (e)=>{
                    const feature = e.features[0];
                    if (!feature || feature.geometry.type !== 'Polygon') return;
                    const areaHectares = calculateAreaHectares(feature);
                    // Basic validation
                    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$turf$2f$boolean$2d$valid$2f$dist$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(feature)) {
                        console.warn('Updated polygon is invalid');
                        return;
                    }
                    // Update store
                    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"].getState().setSelectedPolygon(feature.geometry, areaHectares);
                    // Call callback using ref
                    onPolygonUpdateRef.current?.(feature.geometry, areaHectares);
                }
            }["PolygonDrawer.useEffect.handleDrawUpdate"];
            // Handle draw.delete event
            const handleDrawDelete = {
                "PolygonDrawer.useEffect.handleDrawDelete": ()=>{
                    // Clear from store
                    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"].getState().setSelectedPolygon(null);
                    // Call callback using ref
                    onPolygonDeleteRef.current?.();
                }
            }["PolygonDrawer.useEffect.handleDrawDelete"];
            // Add event listeners
            map.on('draw.create', handleDrawCreate);
            map.on('draw.update', handleDrawUpdate);
            map.on('draw.delete', handleDrawDelete);
            // Cleanup
            return ({
                "PolygonDrawer.useEffect": ()=>{
                    map.off('draw.create', handleDrawCreate);
                    map.off('draw.update', handleDrawUpdate);
                    map.off('draw.delete', handleDrawDelete);
                    if (drawRef.current) {
                        try {
                            map.removeControl(drawRef.current);
                        } catch  {
                        // Control might already be removed
                        }
                        drawRef.current = null;
                    }
                }
            })["PolygonDrawer.useEffect"];
        }
    }["PolygonDrawer.useEffect"], [
        map,
        enabled,
        calculateAreaHectares
    ]); // Removed callback dependencies!
    // This is a headless component - no UI to render
    return null;
}
_s(PolygonDrawer, "APfi43H+a73KGXCxHpR1ie7Xy4M=");
_c = PolygonDrawer;
const __TURBOPACK__default__export__ = PolygonDrawer;
var _c;
__turbopack_context__.k.register(_c, "PolygonDrawer");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Map/DrawingToolsWrapper.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DrawingToolsWrapper",
    ()=>DrawingToolsWrapper,
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Map$2f$PolygonDrawer$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/Map/PolygonDrawer.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/stores/useMapStore.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/sonner/dist/index.mjs [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature();
'use client';
;
;
;
;
function DrawingToolsWrapper() {
    _s();
    const { map } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"])();
    const [isReady, setIsReady] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    // Wait for map to be loaded and have required methods
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "DrawingToolsWrapper.useEffect": ()=>{
            if (map && typeof map.addControl === 'function') {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setIsReady(true);
            } else {
                setIsReady(false);
            }
        }
    }["DrawingToolsWrapper.useEffect"], [
        map
    ]);
    // Event handlers - can be extended to add toast notifications, etc.
    const handlePolygonComplete = (_polygon, areaHectares)=>{
        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["toast"].success('Assessment Area Created', {
            description: `${areaHectares.toFixed(2)} hectares selected.`
        });
    };
    const handlePolygonUpdate = ()=>{
    // Polygon updated - could add visual feedback here
    };
    const handlePolygonDelete = ()=>{
        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$sonner$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["toast"].info('Assessment Area Removed');
    };
    // Don't render until map is ready
    if (!isReady || !map) {
        return null;
    }
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$Map$2f$PolygonDrawer$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["PolygonDrawer"], {
        map: map,
        onPolygonComplete: handlePolygonComplete,
        onPolygonUpdate: handlePolygonUpdate,
        onPolygonDelete: handlePolygonDelete,
        maxAreaHectares: 1000,
        enabled: true
    }, void 0, false, {
        fileName: "[project]/src/components/Map/DrawingToolsWrapper.tsx",
        lineNumber: 49,
        columnNumber: 5
    }, this);
}
_s(DrawingToolsWrapper, "N5xEMxXHMCHBWODN9aTGzFPmlTI=", false, function() {
    return [
        __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"]
    ];
});
_c = DrawingToolsWrapper;
const __TURBOPACK__default__export__ = DrawingToolsWrapper;
var _c;
__turbopack_context__.k.register(_c, "DrawingToolsWrapper");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/ui/card.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Card",
    ()=>Card,
    "CardAction",
    ()=>CardAction,
    "CardContent",
    ()=>CardContent,
    "CardDescription",
    ()=>CardDescription,
    "CardFooter",
    ()=>CardFooter,
    "CardHeader",
    ()=>CardHeader,
    "CardTitle",
    ()=>CardTitle
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/utils.ts [app-client] (ecmascript)");
;
;
function Card({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 7,
        columnNumber: 5
    }, this);
}
_c = Card;
function CardHeader({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-header",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 20,
        columnNumber: 5
    }, this);
}
_c1 = CardHeader;
function CardTitle({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-title",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("leading-none font-semibold", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 33,
        columnNumber: 5
    }, this);
}
_c2 = CardTitle;
function CardDescription({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-description",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("text-muted-foreground text-sm", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 43,
        columnNumber: 5
    }, this);
}
_c3 = CardDescription;
function CardAction({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-action",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 53,
        columnNumber: 5
    }, this);
}
_c4 = CardAction;
function CardContent({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-content",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("px-6", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 66,
        columnNumber: 5
    }, this);
}
_c5 = CardContent;
function CardFooter({ className, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        "data-slot": "card-footer",
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("flex items-center px-6 [.border-t]:pt-6", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/src/components/ui/card.tsx",
        lineNumber: 76,
        columnNumber: 5
    }, this);
}
_c6 = CardFooter;
;
var _c, _c1, _c2, _c3, _c4, _c5, _c6;
__turbopack_context__.k.register(_c, "Card");
__turbopack_context__.k.register(_c1, "CardHeader");
__turbopack_context__.k.register(_c2, "CardTitle");
__turbopack_context__.k.register(_c3, "CardDescription");
__turbopack_context__.k.register(_c4, "CardAction");
__turbopack_context__.k.register(_c5, "CardContent");
__turbopack_context__.k.register(_c6, "CardFooter");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/Map/AreaInfoPanel.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AreaInfoPanel",
    ()=>AreaInfoPanel,
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/stores/useMapStore.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$card$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/ui/card.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/ui/button.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$x$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__X$3e$__ = __turbopack_context__.i("[project]/node_modules/lucide-react/dist/esm/icons/x.js [app-client] (ecmascript) <export default as X>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$map$2d$pin$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__MapPin$3e$__ = __turbopack_context__.i("[project]/node_modules/lucide-react/dist/esm/icons/map-pin.js [app-client] (ecmascript) <export default as MapPin>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$square$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Square$3e$__ = __turbopack_context__.i("[project]/node_modules/lucide-react/dist/esm/icons/square.js [app-client] (ecmascript) <export default as Square>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$activity$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Activity$3e$__ = __turbopack_context__.i("[project]/node_modules/lucide-react/dist/esm/icons/activity.js [app-client] (ecmascript) <export default as Activity>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature();
'use client';
;
;
;
;
;
;
function AreaInfoPanel() {
    _s();
    const { selectedPolygon, selectedAreaHectares, setSelectedPolygon, map, jobId, jobStatus, downloadUrl, setJobId, setJobStatus, setDownloadUrl, overlayBBox, setOverlayBBox, legend, setLegend } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"])();
    const router = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRouter"])();
    const params = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useParams"])();
    const locale = params?.locale || 'en';
    const computeBBox = (polygon)=>{
        const coords = polygon.coordinates[0];
        const lons = coords.map((c)=>c[0]);
        const lats = coords.map((c)=>c[1]);
        return {
            west: Math.min(...lons),
            east: Math.max(...lons),
            south: Math.min(...lats),
            north: Math.max(...lats)
        };
    };
    const handleClear = ()=>{
        // Clear from MapboxDraw if exists
        if (map) {
            // Find and clear MapboxDraw
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const drawControl = map._controls?.find(// eslint-disable-next-line @typescript-eslint/no-explicit-any
            (control)=>control.deleteAll);
            if (drawControl) {
                drawControl.deleteAll();
            }
        }
        // Clear from Zustand
        setSelectedPolygon(null);
        setOverlayBBox(null);
        setLegend(null);
    };
    /*
    const handleAnalyze = () => {
      // Navigate to dashboard with area size and center coordinates
      const query = new URLSearchParams();
      query.set('area', selectedAreaHectares.toFixed(2));
      query.set('lat', centerLat.toFixed(4));
      query.set('lng', centerLng.toFixed(4));
      
      router.push(`/${locale}/dashboard?${query.toString()}`);
    };
  */ const runAnalysis = async ()=>{
        if (!selectedPolygon) return;
        const bbox = computeBBox(selectedPolygon);
        setJobStatus("QUEUED");
        setDownloadUrl(null);
        setOverlayBBox(null);
        setLegend(null);
        const res = await fetch("/api/jobs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                polygon: selectedPolygon
            })
        });
        const data = await res.json();
        setJobId(data.job_id);
        setJobStatus(data.status);
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "AreaInfoPanel.useEffect": ()=>{
            if (!jobId) return;
            const id = setInterval({
                "AreaInfoPanel.useEffect.id": async ()=>{
                    const res = await fetch(`/api/jobs/${jobId}`);
                    const data = await res.json();
                    setJobStatus(data.status);
                    if ([
                        "SUCCEEDED",
                        "FAILED",
                        "CANCELLED"
                    ].includes(data.status)) {
                        clearInterval(id);
                        if (data.status === "SUCCEEDED") {
                            const r = await fetch(`/api/jobs/${jobId}/results`);
                            const rd = await r.json();
                            const overlay = rd.artifacts?.find({
                                "AreaInfoPanel.useEffect.id": (a)=>a.name === "overlay_local.png"
                            }["AreaInfoPanel.useEffect.id"]);
                            if (overlay?.download_url) setDownloadUrl(overlay.download_url);
                            // use requested display bbox for placement
                            const b = rd.metadata?.bbox_display_4326;
                            if (b) setOverlayBBox(b);
                            const legendPayload = rd.metadata?.legend;
                            if (legendPayload) setLegend(legendPayload);
                        }
                    }
                }
            }["AreaInfoPanel.useEffect.id"], 5000);
            return ({
                "AreaInfoPanel.useEffect": ()=>clearInterval(id)
            })["AreaInfoPanel.useEffect"];
        }
    }["AreaInfoPanel.useEffect"], [
        jobId
    ]);
    // Don't render if no polygon is selected
    if (!selectedPolygon || selectedAreaHectares === null) {
        return null;
    }
    // Convert hectares to acres (1 hectare = 2.471 acres)
    const areaAcres = selectedAreaHectares * 2.471;
    // Get center point of polygon for display
    const coords = selectedPolygon.coordinates[0];
    const centerLng = coords.reduce((sum, c)=>sum + c[0], 0) / coords.length;
    const centerLat = coords.reduce((sum, c)=>sum + c[1], 0) / coords.length;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$card$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Card"], {
        className: "absolute bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-72 bg-background/90 backdrop-blur p-3 md:p-4 rounded-lg border border-border shadow-lg z-10 transition-all",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "flex items-center justify-between mb-1",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "flex items-center gap-2",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$square$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Square$3e$__["Square"], {
                                className: "w-4 h-4 text-primary"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 135,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                                className: "text-sm font-semibold",
                                children: "Selected Area"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 136,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                        lineNumber: 134,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Button"], {
                        variant: "ghost",
                        size: "icon",
                        className: "h-6 w-6",
                        onClick: handleClear,
                        "aria-label": "Clear selection",
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$x$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__X$3e$__["X"], {
                            className: "w-4 h-4"
                        }, void 0, false, {
                            fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                            lineNumber: 145,
                            columnNumber: 11
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                        lineNumber: 138,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                lineNumber: 133,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "space-y-2 md:space-y-3",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "bg-surface-dark rounded-lg p-2 md:p-3",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-[10px] md:text-xs text-muted-foreground mb-1",
                                children: "Area Size"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 153,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "flex items-baseline gap-2",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        className: "text-xl md:text-2xl font-bold text-primary",
                                        children: selectedAreaHectares.toFixed(2)
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                        lineNumber: 155,
                                        columnNumber: 13
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        className: "text-xs md:text-sm text-muted-foreground",
                                        children: "hectares"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                        lineNumber: 158,
                                        columnNumber: 13
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 154,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-[10px] md:text-xs text-muted-foreground mt-0.5",
                                children: [
                                    "(",
                                    areaAcres.toFixed(2),
                                    " acres)"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 160,
                                columnNumber: 11
                            }, this),
                            jobStatus && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-xs text-muted-foreground",
                                children: [
                                    "Job status: ",
                                    jobStatus
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 163,
                                columnNumber: 25
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                        lineNumber: 152,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "flex justify-between items-center text-[10px] md:text-xs text-muted-foreground",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "flex items-center gap-2",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$map$2d$pin$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__MapPin$3e$__["MapPin"], {
                                        className: "w-3 h-3"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                        lineNumber: 169,
                                        columnNumber: 13
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        children: [
                                            centerLat.toFixed(4),
                                            ", ",
                                            centerLng.toFixed(4)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                        lineNumber: 170,
                                        columnNumber: 13
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 168,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                children: [
                                    coords.length - 1,
                                    " pts"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 174,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                        lineNumber: 167,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Button"], {
                        className: "w-full mt-1",
                        variant: "default",
                        size: "sm",
                        //          onClick={handleAnalyze}
                        onClick: runAnalysis,
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$activity$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Activity$3e$__["Activity"], {
                                className: "mr-2 h-4 w-4"
                            }, void 0, false, {
                                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                                lineNumber: 185,
                                columnNumber: 11
                            }, this),
                            "Analyze Solar Potential"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                        lineNumber: 178,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
                lineNumber: 150,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/Map/AreaInfoPanel.tsx",
        lineNumber: 131,
        columnNumber: 5
    }, this);
}
_s(AreaInfoPanel, "4JUepqjt3p8gJc4SCanTXw5GFiY=", false, function() {
    return [
        __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$stores$2f$useMapStore$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMapStore"],
        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRouter"],
        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useParams"]
    ];
});
_c = AreaInfoPanel;
const __TURBOPACK__default__export__ = AreaInfoPanel;
var _c;
__turbopack_context__.k.register(_c, "AreaInfoPanel");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
]);

//# sourceMappingURL=src_components_d0915c8d._.js.map