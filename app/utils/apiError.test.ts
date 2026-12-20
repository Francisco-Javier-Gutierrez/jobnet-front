import { describe, it, expect } from "vitest";
import { extractApiErrorMessage } from "./apiError";

describe("extractApiErrorMessage", () => {
  it("extracts nested message from Nitro H3 createError wrapper without returning boolean 'true'", () => {
    const h3Body = {
      error: true,
      url: "https://example.com/api/posts",
      statusCode: 400,
      statusMessage: "Bad Request",
      message: "Bad Request",
      data: {
        error:
          "Contenido bloqueado por el filtro de seguridad: se detectaron términos o acrónimos no permitidos.",
        details: ["term1"],
      },
    };

    // As FetchError where error.data IS the H3 JSON body
    const fetchErr = {
      statusCode: 400,
      statusMessage: "Bad Request",
      message: '[POST] "/api/posts": 400 Bad Request',
      data: h3Body,
      response: { _data: h3Body },
    };

    expect(extractApiErrorMessage(fetchErr, "Fallback")).toBe(
      "Contenido bloqueado por el filtro de seguridad: se detectaron términos o acrónimos no permitidos.",
    );
    expect(extractApiErrorMessage(h3Body, "Fallback")).toBe(
      "Contenido bloqueado por el filtro de seguridad: se detectaron términos o acrónimos no permitidos.",
    );
  });

  it("extracts direct AWS API error strings cleanly", () => {
    const awsErr = {
      statusCode: 400,
      data: {
        error: "La vacante infringe las políticas de igualdad laboral.",
      },
    };
    expect(extractApiErrorMessage(awsErr, "Fallback")).toBe(
      "La vacante infringe las políticas de igualdad laboral.",
    );
  });

  it("ignores boolean error flags and generic HTTP status labels when falling back", () => {
    const emptyH3 = {
      message: '[POST] "/api/posts": 400 Bad Request',
      data: {
        error: true,
        statusCode: 400,
        statusMessage: "Bad Request",
        message: "Bad Request",
        data: {},
      },
    };
    expect(extractApiErrorMessage(emptyH3, "No se pudo publicar.")).toBe(
      "No se pudo publicar.",
    );
  });
});
