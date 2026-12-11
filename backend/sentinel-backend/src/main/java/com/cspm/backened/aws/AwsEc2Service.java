package com.cspm.backened.aws;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.ec2.Ec2Client;
import software.amazon.awssdk.services.ec2.model.DescribeInstancesRequest;
import software.amazon.awssdk.services.ec2.model.DescribeSecurityGroupsRequest;
import software.amazon.awssdk.services.ec2.model.Instance;
import software.amazon.awssdk.services.ec2.model.Reservation;
import software.amazon.awssdk.services.ec2.model.SecurityGroup;

import java.util.List;

@Service
public class AwsEc2Service {

    private static final Logger log = LoggerFactory.getLogger(AwsEc2Service.class);

    private final AwsClientProvider awsClientProvider;

    public AwsEc2Service() {
        this.awsClientProvider = new AwsClientProvider();
    }

    @Autowired
    public AwsEc2Service(AwsClientProvider awsClientProvider) {
        this.awsClientProvider = awsClientProvider;
    }

    public List<Instance> getInstances() {
        Region region = awsClientProvider.getConfiguredRegion();
        log.debug("Querying EC2 instances in region {}", region.id());

        try (Ec2Client ec2Client = awsClientProvider.createEc2Client(region)) {
            DescribeInstancesRequest request = DescribeInstancesRequest.builder().build();
            var response = ec2Client.describeInstances(request);
            return response.reservations()
                    .stream()
                    .map(Reservation::instances)
                    .flatMap(List::stream)
                    .toList();
        }
    }

    public List<SecurityGroup> getSecurityGroups(Instance instance) {
        Region region = awsClientProvider.getConfiguredRegion();
        try (Ec2Client ec2Client = awsClientProvider.createEc2Client(region)) {
            List<String> securityGroupIds = instance.securityGroups()
                    .stream()
                    .map(group -> group.groupId())
                    .toList();

            if (securityGroupIds.isEmpty()) {
                return List.of();
            }

            DescribeSecurityGroupsRequest request = DescribeSecurityGroupsRequest.builder()
                    .groupIds(securityGroupIds)
                    .build();

            return ec2Client.describeSecurityGroups(request).securityGroups();
        }
    }

    public List<SecurityGroup> getAllSecurityGroups(Region region) {
        Region reg = region != null ? region : awsClientProvider.getConfiguredRegion();
        try (Ec2Client ec2Client = awsClientProvider.createEc2Client(reg)) {
            return ec2Client.describeSecurityGroups().securityGroups();
        }
    }
}
