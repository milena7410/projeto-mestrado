import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { Camera, Keyboard, ScanLine, X } from 'lucide-react'
import { Btn } from './ui'

// Leitura do código de barras da pulseira: câmera do celular (ZXing), leitor USB/Bluetooth
// em modo teclado (wedge) ou digitação manual. Em demonstração, a opção "simular" agiliza.
export function Scanner({ titulo, esperado, onLeitura, onFechar, sugestoes = [] }: { titulo: string; esperado?: string; onLeitura: (codigo: string, via: 'scan' | 'manual') => void; onFechar: () => void; sugestoes?: { label: string; codigo: string }[] }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const ctrlRef = useRef<IScannerControls | null>(null)
  const temCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext
  const [modo, setModo] = useState<'camera' | 'teclado'>(temCamera ? 'camera' : 'teclado')
  const [erroCam, setErroCam] = useState<string>()
  const [txt, setTxt] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const cbRef = useRef(onLeitura)
  cbRef.current = onLeitura

  useEffect(() => {
    if (modo !== 'camera') {
      inputRef.current?.focus()
      return
    }
    const hints = new Map()
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.EAN_13, BarcodeFormat.QR_CODE])
    hints.set(DecodeHintType.TRY_HARDER, true)
    const reader = new BrowserMultiFormatReader(hints)
    let ativo = true
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, videoRef.current!, (res, _err, controls) => {
        ctrlRef.current = controls
        if (res && ativo) {
          ativo = false
          controls.stop()
          if (navigator.vibrate) navigator.vibrate(80)
          cbRef.current(res.getText(), 'scan')
        }
      })
      .catch((e) => setErroCam(String(e?.message ?? e)))
    return () => {
      ativo = false
      ctrlRef.current?.stop()
    }
  }, [modo])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onFechar}>
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-semibold">
            <ScanLine size={18} className="text-brand-700" />
            {titulo}
          </h3>
          <button onClick={onFechar} className="rounded-md p-1 hover:bg-black/5" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-black/[0.04] p-1 text-sm">
          <button onClick={() => setModo('teclado')} className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 ${modo === 'teclado' ? 'bg-white font-medium shadow-sm' : 'text-ink-2'}`}>
            <Keyboard size={15} /> Leitor / digitação
          </button>
          <button onClick={() => setModo('camera')} className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 ${modo === 'camera' ? 'bg-white font-medium shadow-sm' : 'text-ink-2'}`}>
            <Camera size={15} /> Câmera
          </button>
        </div>

        {modo === 'camera' ? (
          <div className="relative overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-white/80" />
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-crit/80 shadow-[0_0_12px_rgba(220,60,61,.9)]" />
            <p className="absolute inset-x-0 top-2 text-center text-xs font-medium text-white drop-shadow">Enquadre o código de barras da pulseira na moldura</p>
            {erroCam && <p className="absolute inset-x-0 bottom-0 bg-black/70 p-2 text-xs text-white">Não foi possível abrir a câmera ({erroCam}). Permita o acesso à câmera no navegador ou use o modo leitor/digitação.</p>}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (txt.trim()) onLeitura(txt.trim(), 'scan')
            }}
          >
            <p className="mb-2 text-xs text-ink-2">Aponte o leitor de código de barras para a pulseira (o leitor “digita” e envia Enter) ou digite o código.</p>
            <input ref={inputRef} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="HCAA…" className="tabular w-full rounded-lg border border-black/15 px-3 py-2.5 font-mono text-base outline-none focus:border-brand-500" />
            <Btn type="submit" className="mt-2 w-full">
              Confirmar leitura
            </Btn>
          </form>
        )}

        {(sugestoes.length > 0 || esperado) && (
          <div className="mt-4 border-t border-black/10 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-2">Modo demonstração — simular leitura</p>
            <div className="flex flex-wrap gap-2">
              {esperado && (
                <Btn variant="ghost" className="text-xs" onClick={() => onLeitura(esperado, 'scan')}>
                  Pulseira correta
                </Btn>
              )}
              {sugestoes.map((s) => (
                <Btn key={s.codigo} variant="ghost" className="text-xs" onClick={() => onLeitura(s.codigo, 'scan')}>
                  {s.label}
                </Btn>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
