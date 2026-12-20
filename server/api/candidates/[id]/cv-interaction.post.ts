import { defineEventHandler, readBody, getRouterParam } from "h3";
import fs from "fs";
import path from "path";
import webpush from "web-push";
import { getErrorDebugMessage } from "../../../utils/proxyError";
import { getBackendAuthHeaders } from "../../../utils/backendAuth";

const localVapidSubject =
  process.env.VAPID_SUBJECT || "mailto:contacto@franciscojgh.com";
const localVapidPublicKey = process.env.VAPID_PUBLIC_KEY?.trim() || "";
const localVapidPrivateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
const localWebPushEnabled = Boolean(
  localVapidPublicKey && localVapidPrivateKey,
);

if (localWebPushEnabled) {
  webpush.setVapidDetails(
    localVapidSubject,
    localVapidPublicKey,
    localVapidPrivateKey,
  );
}

export default defineEventHandler(async (event) => {
  const candidateId = getRouterParam(event, "id");
  if (!candidateId) {
    return { error: "Missing candidate id" };
  }

  const body = (await readBody(event)) || {};
  const config = useRuntimeConfig();

  // 1. Forward to backend AWS Lambda / DynamoDB if apiUrl is configured
  if (config.public?.apiUrl) {
    const forwardHeaders = await getBackendAuthHeaders(event);

    try {
      const backendRes = await $fetch<Record<string, unknown>>(
        `${config.public.apiUrl}/profile/${candidateId}/cv-interaction`,
        {
          method: "POST",
          body,
          headers: forwardHeaders,
        },
      );
      if (backendRes) {
        return backendRes;
      }
    } catch (backendErr) {
      console.warn(
        "[Nitro cv-interaction] Backend forwarding returned error:",
        getErrorDebugMessage(backendErr),
      );
    }
  }

  const action = (body.action || "VIEW").toUpperCase();
  const companyName = body.companyName || "Una organización reclutadora";
  const recruiterName = body.recruiterName || "";
  const vacancyTitle = body.vacancyTitle || "";

  const recruiterEntity = recruiterName
    ? `${recruiterName} (${companyName})`
    : companyName;

  const isDownload = action === "DOWNLOAD";
  const title = isDownload
    ? "Tu CV ha sido descargado"
    : "Tu CV ha sido visualizado";

  const contextText =
    vacancyTitle && vacancyTitle !== "Vacante seleccionada"
      ? `para la vacante "${vacancyTitle}"`
      : `desde tu perfil profesional`;

  const message = isDownload
    ? `${recruiterEntity} ha descargado tu Currículum Vitae ${contextText}.`
    : `${recruiterEntity} acaba de abrir y visualizar tu Currículum Vitae ${contextText}.`;

  let sentPush = false;

  // Intentar notificar via web-push local si existe suscripción persistida
  try {
    const subPath = path.resolve(
      process.cwd(),
      "..",
      ".push-subscription.json",
    );
    if (localWebPushEnabled && fs.existsSync(subPath)) {
      const subRaw = fs.readFileSync(subPath, "utf-8");
      const subscription = JSON.parse(subRaw);
      if (subscription?.endpoint && subscription?.keys) {
        await webpush.sendNotification(
          subscription,
          JSON.stringify({
            title,
            body: message,
            icon: "/logotipo.svg",
            badge: "/logotipo.svg",
            url: "/candidate/my-applications",
            data: {
              type: "cv_interaction",
              candidateId,
              action,
              companyName,
              timestamp: new Date().toISOString(),
            },
          }),
        );
        sentPush = true;
      }
    }
  } catch (err) {
    console.warn(
      "[CV Interaction Push] Could not send local webpush notification:",
      getErrorDebugMessage(err),
    );
  }

  return {
    success: true,
    candidateId,
    action,
    title,
    message,
    sentPush,
    timestamp: new Date().toISOString(),
  };
});
