import { Modal } from './Modal'
interface Props { open: boolean; title: string; message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void }
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel }: Props) {
  return (
    <Modal open={open} title={title} onClose={onCancel} footer={<><button className="btn" onClick={onCancel}>Cancel</button><button className="btn btn--primary" onClick={onConfirm}>{confirmLabel}</button></>}>
      <p>{message}</p>
    </Modal>
  )
}
