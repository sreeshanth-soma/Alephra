// A file chosen or dropped on the Reports page, handed to the upload page. It lives in this tab's memory only:
// the link to the upload page is a client-side navigation, so the module (and the file) is still there.
let pending: File | null = null;

export function setPendingUpload(file: File) {
  pending = file;
}

export function takePendingUpload(): File | null {
  const file = pending;
  pending = null;
  return file;
}
