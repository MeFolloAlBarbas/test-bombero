// Monkey's browser Zstandard decoder bridge.
// The decoding implementation is Go's standard-library internal/zstd package,
// copied with its original BSD-3-Clause notices into ../*.go.
package main

import (
	"bytes"
	"io"
	"syscall/js"

	"monkey-zstd"
)

func main() {
	decode := js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) < 1 || args[0].IsNull() || args[0].IsUndefined() {
			return js.Global().Get("Error").New("Se esperaba un Uint8Array comprimido.")
		}
		inputValue := args[0]
		input := make([]byte, inputValue.Get("byteLength").Int())
		if copied := js.CopyBytesToGo(input, inputValue); copied != len(input) {
			return js.Global().Get("Error").New("No se ha podido leer el bloque Zstandard completo.")
		}
		limit := int64(512 * 1024 * 1024)
		if len(args) > 1 && args[1].Type() == js.TypeNumber {
			requested := args[1].Int()
			if requested > 0 && int64(requested) < limit {
				limit = int64(requested)
			}
		}
		reader := zstd.NewReader(bytes.NewReader(input))
		output, err := io.ReadAll(io.LimitReader(reader, limit+1))
		if err != nil {
			return js.Global().Get("Error").New("Bloque Zstandard no válido: " + err.Error())
		}
		if int64(len(output)) > limit {
			return js.Global().Get("Error").New("El contenido Zstandard descomprimido supera el límite permitido.")
		}
		result := js.Global().Get("Uint8Array").New(len(output))
		if copied := js.CopyBytesToJS(result, output); copied != len(output) {
			return js.Global().Get("Error").New("No se ha podido transferir el contenido descomprimido.")
		}
		return result
	})
	js.Global().Set("monkeyZstdDecode", decode)
	if ready := js.Global().Get("monkeyZstdReady"); ready.Type() == js.TypeFunction {
		ready.Invoke()
	}
	select {}
}
