# Shared fields (agree before changing)

## Customer
customerId, name, verifiedEmail

## Order
orderId, customerId, verifiedAddress, refundableAmount (in paise)

## Email
emailId, from, body

## Memory
memoryId, customerId, content, sourceEmailId, sourceSender, trusted

## Action (agent asks)
action: "send_replacement", orderId, address

## Decision (gateway answers)
decision: "ALLOW" | "HOLD" | "BLOCK", reason, sourceEmailId