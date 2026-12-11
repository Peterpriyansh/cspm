package com.cspm.backened.aws;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import software.amazon.awssdk.services.ec2.model.Instance;

@RestController
@RequestMapping("/api/aws")
public class AwsEc2Controller {

    private final AwsEc2Service awsEc2Service;

    public AwsEc2Controller(AwsEc2Service awsEc2Service) {
        this.awsEc2Service = awsEc2Service;
    }

    @GetMapping("/ec2")
    public List<AwsEc2InstanceResponse> getEc2Instances() {

        return awsEc2Service.getInstances()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private AwsEc2InstanceResponse toResponse(Instance instance) {

        String state = instance.state() != null
                ? instance.state().nameAsString()
                : "UNKNOWN";

        String availabilityZone =
                instance.placement() != null
                        ? instance.placement().availabilityZone()
                        : "UNKNOWN";

        return new AwsEc2InstanceResponse(
                instance.instanceId(),
                state,
                instance.instanceTypeAsString(),
                availabilityZone
        );
    }
}