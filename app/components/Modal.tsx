"use client"

import { useEffect, useRef } from "react"
import { X } from "lucide-react"

/** 공통 팝업. 브라우저 기본 <dialog>라 Esc 닫기·초점 가두기가 그대로 동작한다. 휴대폰에서는 아래에서 올라온다. */
export default function Modal({ title, desc, wide, onClose, children }: {
  title: string
  desc?: string
  wide?: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    document.body.style.overflow = "hidden"
    return () => {
      dialog?.close()
      document.body.style.overflow = ""
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={`im im-dialog${wide ? " wide" : ""}`}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      <div className="im-dialog-box">
        <header>
          <div>
            <h2>{title}</h2>
            {desc && <p>{desc}</p>}
          </div>
          <button type="button" className="im-icon-btn" onClick={onClose} aria-label="닫기"><X size={20} /></button>
        </header>
        <div className="im-dialog-body">{children}</div>
      </div>
    </dialog>
  )
}
