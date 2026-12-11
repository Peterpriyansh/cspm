package com.cspm.backened.aws;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;

import software.amazon.awssdk.services.ec2.model.Instance;

@Service
public class AwsResourceSyncService {

    private final AwsEc2Service awsEc2Service;
    private final AwsEc2Mapper awsEc2Mapper;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final UserRepository userRepository;

    public AwsResourceSyncService(
            AwsEc2Service awsEc2Service,
            AwsEc2Mapper awsEc2Mapper,
            CloudAccountRepository cloudAccountRepository,
            CloudResourceRepository cloudResourceRepository,
            UserRepository userRepository) {

        this.awsEc2Service = awsEc2Service;
        this.awsEc2Mapper = awsEc2Mapper;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public List<CloudResource> sync(
            Long cloudAccountId,
            String email) {

        user currentUser =
                userRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new RuntimeException("User not found"));

        CloudAccount cloudAccount =
                cloudAccountRepository
                        .findByIdAndOwner(
                                cloudAccountId,
                                currentUser
                        )
                        .orElseThrow(() ->
                                new RuntimeException("Cloud account not found"));

        List<Instance> instances =
                awsEc2Service.getInstances();

        return instances.stream()
                .map(instance ->
                        syncInstance(instance, cloudAccount))
                .toList();
    }

    private CloudResource syncInstance(
            Instance instance,
            CloudAccount cloudAccount) {

        CloudResource mapped =
                awsEc2Mapper.map(instance);

        CloudResource resource =
                new CloudResource();

        resource.setResourceId(
                mapped.getResourceId()
        );

        resource.setResourceType(
                mapped.getResourceType()
        );

        resource.setResourceName(
                mapped.getResourceName()
        );

        resource.setRegion(
                mapped.getRegion()
        );

        resource.setStatus(
                mapped.getStatus()
        );

        resource.setConfiguration(
                mapped.getConfiguration()
        );

        resource.setCloudAccount(
                cloudAccount
        );

        return cloudResourceRepository.save(resource);
    }
}