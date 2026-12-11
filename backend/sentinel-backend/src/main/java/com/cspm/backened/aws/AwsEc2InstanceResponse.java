package com.cspm.backened.aws;

public class AwsEc2InstanceResponse {

    private String instanceId;
    private String state;
    private String instanceType;
    private String availabilityZone;

    public AwsEc2InstanceResponse(
            String instanceId,
            String state,
            String instanceType,
            String availabilityZone) {

        this.instanceId = instanceId;
        this.state = state;
        this.instanceType = instanceType;
        this.availabilityZone = availabilityZone;
    }

    public String getInstanceId() {
        return instanceId;
    }

    public String getState() {
        return state;
    }

    public String getInstanceType() {
        return instanceType;
    }

    public String getAvailabilityZone() {
        return availabilityZone;
    }
}