import { app, HttpRequest, HttpResponseInit, InvocationContext, output } from "@azure/functions";

const queueOutput = output.storageQueue({
    queueName: "messages",
    connection: "AzureWebJobsStorage",
});

export async function httpTrigger1(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Received request: ${request.method} ${request.url}`);

    let payload: unknown;
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
        payload = await request.json();
    } else {
        const text = await request.text();
        payload = text ? { message: text } : {};
    }

    context.extraOutputs.set(queueOutput, JSON.stringify(payload));

    context.log(`Message queued: ${JSON.stringify(payload)}`);

    return {
        status: 202,
        jsonBody: { status: "queued", payload },
    };
}

app.http("httpTrigger1", {
    methods: ["POST"],
    authLevel: "anonymous",
    extraOutputs: [queueOutput],
    handler: httpTrigger1,
});
