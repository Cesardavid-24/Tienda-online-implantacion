erDiagram
    %% ===== SEGURIDAD Y CONFIGURACIÓN =====
    roles {
        int id_rol PK
    }
    usuarios {
        int id_usuario PK
        int id_rol FK
    }
    configuracion_negocio {
        int id_config PK
    }
    tasas_cambio {
        int id_tasa PK
        int id_usuario FK
    }

    %% ===== CATÁLOGO E INVENTARIO =====
    productos {
        int id_producto PK
    }
    colores {
        int id_color PK
    }
    tallas {
        int id_talla PK
    }
    producto_variantes {
        int id_variante PK
        int id_producto FK
        int id_color FK
        int id_talla FK
    }
    movimientos_inventario {
        int id_movimiento PK
        int id_variante FK
        int id_usuario FK
    }

    %% ===== GEOGRAFÍA (TABLAS EXISTENTES) =====
    estados {
        int id_estado PK
    }
    ciudades {
        int id_ciudad PK
        int id_estado FK
    }
    municipios {
        int id_municipio PK
        int id_estado FK
    }
    parroquias {
        int id_parroquia PK
        int id_municipio FK
    }

    %% ===== VENTAS Y DOCUMENTOS =====
    clientes {
        int id_cliente PK
    }
    pedidos {
        int id_pedido PK
        int id_cliente FK
        int id_vendedor FK
        int id_estado FK
        int id_ciudad FK
        int id_municipio FK
        int id_parroquia FK
        int id_tasa FK
    }
    pedido_detalles {
        int id_detalle PK
        int id_pedido FK
        int id_variante FK
    }
    notas_entrega {
        int id_nota PK
        int id_pedido FK
        int id_vendedor FK
        int id_config_negocio FK
    }

    %% ===== RELACIONES =====
    roles ||--o{ usuarios : "asigna"
    usuarios |o--o{ tasas_cambio : "registra"
    usuarios ||--o{ movimientos_inventario : "ejecuta"
    usuarios |o--o{ pedidos : "verifica pago"
    usuarios ||--o{ notas_entrega : "emite"

    productos ||--o{ producto_variantes : "tiene"
    colores ||--o{ producto_variantes : "define"
    tallas ||--o{ producto_variantes : "define"
    producto_variantes ||--o{ movimientos_inventario : "registra kardex"
    producto_variantes ||--o{ pedido_detalles : "se vende en"

    estados ||--o{ ciudades : "contiene"
    estados ||--o{ municipios : "contiene"
    municipios ||--o{ parroquias : "contiene"

    estados ||--o{ pedidos : "destino estado"
    ciudades ||--o{ pedidos : "destino ciudad"
    municipios ||--o{ pedidos : "destino municipio"
    parroquias |o--o{ pedidos : "destino parroquia"

    clientes ||--o{ pedidos : "realiza"
    tasas_cambio ||--o{ pedidos : "aplica tasa BCV"
    pedidos ||--|{ pedido_detalles : "detalla"
    pedidos ||--o| notas_entrega : "genera (1 a 1)"
    configuracion_negocio ||--o{ notas_entrega : "encabeza"