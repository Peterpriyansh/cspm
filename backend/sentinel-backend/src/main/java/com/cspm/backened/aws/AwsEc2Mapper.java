package com.cspm.backened.aws;

import java.util.List;
import java.util.stream.Collectors;

import com.cspm.backened.cloud.CloudResource;

import org.springframework.stereotype.Component;

import software.amazon.awssdk.services.ec2.model.Instance;
import software.amazon.awssdk.services.ec2.model.SecurityGroup;
import software.amazon.awssdk.services.ec2.model.IpPermission;
import software.amazon.awssdk.services.ec2.model.IpRange;

@Component
public class AwsEc2Mapper {

    private final AwsEc2Service awsEc2Service;

    public AwsEc2Mapper(AwsEc2Service awsEc2Service) {
        this.awsEc2Service = awsEc2Service;
    }

    public CloudResource map(Instance instance) {

        CloudResource resource = new CloudResource();

        resource.setResourceId(
                instance.instanceId()
        );

        resource.setResourceType("EC2");

        resource.setResourceName(
                instance.tags().stream()
                        .filter(tag ->
                                "Name".equalsIgnoreCase(tag.key()))
                        .map(tag -> tag.value())
                        .findFirst()
                        .orElse(instance.instanceId())
        );

        resource.setRegion(
                instance.placement() != null
                        ? instance.placement().availabilityZone()
                        : "UNKNOWN"
        );

        resource.setStatus(
                instance.state() != null
                        ? instance.state()
                                .nameAsString()
                                .toUpperCase()
                        : "UNKNOWN"
        );

        List<SecurityGroup> securityGroups =
                awsEc2Service.getSecurityGroups(instance);

        String configuration =
                buildConfiguration(
                        instance,
                        securityGroups
                );

        resource.setConfiguration(configuration);

        return resource;
    }

    private String buildConfiguration(
            Instance instance,
            List<SecurityGroup> securityGroups) {

        StringBuilder json =
                new StringBuilder();

        json.append("{");

        json.append("\"awsSource\":\"LIVE\"");

        json.append(",\"instanceType\":\"")
                .append(instance.instanceTypeAsString())
                .append("\"");

        json.append(",\"securityGroups\":[");

        for (int i = 0; i < securityGroups.size(); i++) {

            SecurityGroup group =
                    securityGroups.get(i);

            if (i > 0) {
                json.append(",");
            }

            json.append("{");

            json.append("\"groupId\":\"")
                    .append(group.groupId())
                    .append("\"");

            json.append(",\"groupName\":\"")
                    .append(group.groupName())
                    .append("\"");

            json.append(",\"inboundRules\":[");

            List<IpPermission> permissions =
                    group.ipPermissions();

            for (int j = 0;
                    j < permissions.size();
                    j++) {

                IpPermission permission =
                        permissions.get(j);

                if (j > 0) {
                    json.append(",");
                }

                json.append("{");

                json.append("\"protocol\":\"")
                        .append(permission.ipProtocol())
                        .append("\"");

                if (permission.fromPort() != null) {
                    json.append(",\"fromPort\":")
                            .append(permission.fromPort());
                }

                if (permission.toPort() != null) {
                    json.append(",\"toPort\":")
                            .append(permission.toPort());
                }

                json.append(",\"publicIpv4\":");

                boolean publicIpv4 =
                        permission.ipRanges()
                                .stream()
                                .map(IpRange::cidrIp)
                                .anyMatch(
                                        "0.0.0.0/0"::equals
                                );

                json.append(publicIpv4);

                json.append("}");

            }

            json.append("]");

            json.append("}");

        }

        json.append("]");

        json.append("}");

        return json.toString();
    }
}