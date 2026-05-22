import { app, InvocationContext, output } from "@azure/functions";
import { randomUUID } from "crypto";

const tableOutput = output.table({
    tableName: "messages",
    connection: "AzureWebJobsStorage",
});

export async function storageQueueTrigger1(queueItem: unknown, context: InvocationContext): Promise<void> {
    context.log("Queue trigger fired, raw item:", queueItem);

    const data: Record<string, unknown> =
        typeof queueItem === "string"
            ? JSON.parse(queueItem)
            : (queueItem as Record<string, unknown>);

    const entity = {
        PartitionKey: "messages",
        RowKey: randomUUID(),
        ...data,
    };

    context.extraOutputs.set(tableOutput, entity);

    context.log("Written to Table Storage:", JSON.stringify(entity));
}

app.storageQueue("storageQueueTrigger1", {
    queueName: "messages",
    connection: "AzureWebJobsStorage",
    extraOutputs: [tableOutput],
    handler: storageQueueTrigger1,
});
