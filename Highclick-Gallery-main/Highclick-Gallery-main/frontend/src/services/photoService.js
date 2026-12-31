import axios from "axios";
import api from "./api";

export const listPhotos = (galleryId) =>
  api.get(`/admin/galleries/${galleryId}/photos/`).then((r) => r.data);

// 1) Ask the server for a signed permission slip.
// 2) Upload the photo from the browser STRAIGHT to Cloudinary (it never passes through
//    the Render server, so it uses none of Render's bandwidth).
// 3) Tell the server about it, so it is saved in the database.
export async function uploadPhoto(galleryId, file, onProgress) {
  const { data: sign } = await api.post(`/admin/galleries/${galleryId}/photos/sign/`);

  const form = new FormData();
  Object.entries(sign.fields).forEach(([key, value]) => form.append(key, value));
  form.append("file", file); // the file goes last

  let uploaded;
  try {
    // Plain axios on purpose: the admin login token must not be sent to Cloudinary.
    const res = await axios.post(sign.upload_url, form, {
      onUploadProgress: (e) => onProgress(Math.round((e.loaded / (e.total || file.size)) * 100)),
    });
    uploaded = res.data;
  } catch (err) {
    throw new Error(err.response?.data?.error?.message || "The upload to Cloudinary failed. Please try again.");
  }

  const { data } = await api.post(`/admin/galleries/${galleryId}/photos/register/`, {
    public_id: uploaded.public_id,
    format: uploaded.format,
    secure_url: uploaded.secure_url,
    filename: file.name,
    storage_id: sign.storage_id,
  });
  return data;
}

export const deletePhoto = (photoId) => api.delete(`/admin/photos/${photoId}/`);
