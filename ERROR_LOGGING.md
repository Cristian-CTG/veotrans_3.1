# Sistema de Logging de Errores

## Descripción
Sistema completo de logging de errores con almacenamiento local y sincronización automática con el servidor.

## Características

✅ **Almacenamiento Local**: Errores guardados en AsyncStorage
✅ **Sincronización Automática**: Cada 5 minutos
✅ **Reintentos**: Si falla el envío, se reintenta en la próxima sincronización
✅ **Limpieza Automática**: Elimina errores sincronizados después de 7 días
✅ **Límite de Almacenamiento**: Máximo 50 errores locales
✅ **Estadísticas**: Total, sincronizados, pendientes
✅ **Metadatos Automáticos**: Modelo de dispositivo, versión del sistema, versión de la app

## Instalación

### 1. Integrar el Provider en App.js

```javascript
import { ErrorLogProvider } from './src/context/ErrorLogContext';
import { useServer } from './src/context/ServerContext';

function App() {
  const { deviceId } = useServer();
  
  return (
    <ErrorLogProvider deviceId={deviceId}>
      {/* Tu aplicación */}
    </ErrorLogProvider>
  );
}
```

### 2. Usar en cualquier componente

```javascript
import { useErrorLog } from '../context/ErrorLogContext';

function MyComponent() {
  const { logError, syncErrors, stats } = useErrorLog();
  
  const handleError = async () => {
    try {
      // Tu código que puede fallar
      throw new Error('Algo salió mal');
    } catch (error) {
      // Registrar el error
      await logError({
        message: error.message,
        code: 'MY_ERROR_CODE',
        details: {
          userId: '123',
          additionalInfo: 'cualquier dato relevante'
        },
        screen: 'MyComponent',
        action: 'handleButtonClick'
      });
    }
  };
  
  return (
    <View>
      <Text>Errores pendientes: {stats?.unsynced || 0}</Text>
      <Button title="Sincronizar ahora" onPress={syncErrors} />
    </View>
  );
}
```

## API del Servicio

### `logError(errorData)`
Registra un error localmente.

**Parámetros:**
```javascript
{
  message: string,      // Mensaje del error (requerido)
  code: string,         // Código del error (requerido)
  details: object,      // Detalles adicionales (opcional)
  screen: string,       // Pantalla donde ocurrió (opcional)
  action: string        // Acción que causó el error (opcional)
}
```

**Ejemplo:**
```javascript
await logError({
  message: 'Error al cargar video',
  code: 'VIDEO_LOAD_ERROR',
  details: { videoUrl: 'http://...' },
  screen: 'VideoPlayer',
  action: 'loadVideo'
});
```

### `syncErrors()`
Sincroniza manualmente los errores pendientes con el servidor.

**Retorna:**
```javascript
{
  success: number,  // Cantidad de errores sincronizados exitosamente
  failed: number    // Cantidad de errores que fallaron al sincronizar
}
```

### `getStats()`
Obtiene estadísticas de errores.

**Retorna:**
```javascript
{
  total: number,          // Total de errores almacenados
  synced: number,         // Errores ya sincronizados
  unsynced: number,       // Errores pendientes de sincronizar
  oldestError: string,    // Timestamp del error más antiguo
  newestError: string     // Timestamp del error más reciente
}
```

### `clearAllErrors()`
Elimina todos los errores almacenados localmente.

## Uso Avanzado

### Error Boundary con Logging

```javascript
import React from 'react';
import { useErrorLog } from '../context/ErrorLogContext';

class ErrorBoundary extends React.Component {
  componentDidCatch(error, errorInfo) {
    this.props.logError({
      message: error.message,
      code: 'REACT_ERROR_BOUNDARY',
      details: {
        componentStack: errorInfo.componentStack,
        errorStack: error.stack
      },
      screen: 'ErrorBoundary',
      action: 'componentDidCatch'
    });
  }

  render() {
    return this.props.children;
  }
}

// Wrapper con hook
export default function ErrorBoundaryWithLogging({ children }) {
  const { logError } = useErrorLog();
  return <ErrorBoundary logError={logError}>{children}</ErrorBoundary>;
}
```

### Logging de Errores de Red

```javascript
import { useErrorLog } from '../context/ErrorLogContext';

const MyScreen = () => {
  const { logError } = useErrorLog();
  
  const fetchData = async () => {
    try {
      const response = await api.get('/some-endpoint');
      return response;
    } catch (error) {
      await logError({
        message: `Network error: ${error.message}`,
        code: 'NETWORK_ERROR',
        details: {
          endpoint: '/some-endpoint',
          statusCode: error.response?.status,
          responseData: error.response?.data
        },
        screen: 'MyScreen',
        action: 'fetchData'
      });
      throw error;
    }
  };
};
```

### Panel de Estadísticas

```javascript
import { useErrorLog } from '../context/ErrorLogContext';

const ErrorStatsPanel = () => {
  const { stats, syncErrors, clearAllErrors } = useErrorLog();
  
  return (
    <View style={styles.panel}>
      <Text>Total de errores: {stats?.total || 0}</Text>
      <Text>Sincronizados: {stats?.synced || 0}</Text>
      <Text>Pendientes: {stats?.unsynced || 0}</Text>
      
      <Button 
        title="Sincronizar ahora" 
        onPress={syncErrors}
        disabled={stats?.unsynced === 0}
      />
      
      <Button 
        title="Limpiar todos" 
        onPress={clearAllErrors}
      />
    </View>
  );
};
```

## Configuración

Puedes ajustar los parámetros en `errorLogService.js`:

```javascript
const MAX_STORED_ERRORS = 50;           // Máximo de errores a almacenar
const SYNC_INTERVAL = 5 * 60 * 1000;    // Intervalo de sincronización (5 min)
```

## Endpoint del Backend

El servicio envía errores a:
```
POST /devices/errors
```

**Body:**
```json
{
  "deviceId": "string",
  "message": "string",
  "code": "string",
  "details": {
    "screen": "string",
    "action": "string",
    "deviceModel": "string",
    "systemVersion": "string",
    "appVersion": "string",
    ...
  }
}
```

## Notas Importantes

1. **Inicialización**: El provider debe recibir el `deviceId` del `ServerContext`
2. **Sincronización Automática**: Se ejecuta cada 5 minutos automáticamente
3. **Persistencia**: Los errores se mantienen incluso si se cierra la app
4. **Limpieza**: Los errores sincronizados se eliminan después de 7 días
5. **Límite**: Solo se almacenan los últimos 50 errores para evitar uso excesivo de memoria
